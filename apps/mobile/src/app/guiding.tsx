import { useEffect, useRef, useState } from "react";
import { PanResponder, ScrollView, Text, View, type GestureResponderEvent } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { StatusAlert } from "@/components/ds/StatusAlert.tsx";
import { VoiceStatus } from "@/components/ds/VoiceStatus.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { askPermission } from "@/features/permissions/askPermission.ts";
import { activityLog, nowClock } from "@/state/activityLog.ts";
import { formatAlert, type DetectedAlert, type FormattedAlert } from "@/speech/formatAlert.ts";
import type { SavedPlaceRecord } from "@/services/contracts/backend.ts";
import type { AlertDetail } from "@cue/shared";
import { mainCopy, setupCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";
import { loadObstacleCamera } from "@/features/guiding/loadObstacleCamera.ts";
import type { DoorStatus, ObstacleCameraStatus } from "@/features/guiding/ObstacleCamera.tsx";
import { describeScene, isCriticalHazard, type SeenObject } from "@/services/perception/obstacles.ts";
import { VisibilityMonitor } from "@/services/perception/visibility.ts";
import { usbCamera } from "@/services/device/usbCamera.ts";
import { backgroundGuiding } from "@/services/device/backgroundGuiding.ts";
import { readDoorDetection } from "@/state/doorDetection.ts";
import { onStopGuidingCommand } from "@/features/voice/dictation.ts";
import { GlassesCameraController, type GlassesState } from "@/features/guiding/glassesCamera.ts";
import { RouteGuidance, type GuidanceState } from "@/features/navigation/RouteGuidance.ts";
import { findDestination } from "@/features/navigation/searchDestination.ts";
import { routeCopy, spokenDistance, spokenMinutes } from "@/services/navigation/routeSpeech.ts";

interface LiveAlert extends Omit<FormattedAlert, "kind"> {
  time: string;
  /** When it was said, and whether it was a hazard (Repeat prefers a fresh hazard). */
  at: number;
  hazard: boolean;
}

const GESTURE_HOLD_MS = 2000;
const GESTURE_SWIPE_THRESHOLD_PX = 40;
const KEEP_AWAKE_TAG = "guiding";
/** A "what's in front of me?" answer older than this would describe a different view. */
const MAX_FRAME_AGE_MS = 5000;
const CAMERA_PREVIEW_HEIGHT = 160;
/** Repeat says a hazard again if it was this recent; otherwise where the route stands. */
const REPEAT_HAZARD_MS = 10000;
/** Status lines not spoken within this long (something more urgent was talking) are dropped, not said late. */
const DIRECTION_MAX_AGE_MS = 15000;
/** A turn instruction kept waiting longer than this would be late; a fresh reminder replaces it. */
const TURN_MAX_AGE_MS = 8000;

// "camera": real on-device detection (a Cue build with the native model
// runtime and camera permission). "none": no camera (Expo Go, or camera
// permission refused) — Cue says obstacle detection is off; nothing is
// made up in its place. "pending": still deciding.
type GuidingMode = "pending" | "camera" | "none";

/** obstaclesOnly: "Detect obstacles" from Home (app/detect.tsx) — the same camera, glasses camera,
 * alerts, gestures, Repeat and Stop, with no destination, GPS or directions (for use at home). */
export default function GuidingScreen({ obstaclesOnly = false }: { obstaclesOnly?: boolean } = {}) {
  const speech = useSpeechController();
  const params = useLocalSearchParams<{ placeId?: string }>();
  const placeId = obstaclesOnly ? undefined : params.placeId;

  const [place, setPlace] = useState<SavedPlaceRecord | null>(null);
  const [alerts, setAlerts] = useState<LiveAlert[]>([]);
  const [arrived, setArrived] = useState(false);
  const alertDetailRef = useRef<AlertDetail>("normal");
  const [ObstacleCamera] = useState(loadObstacleCamera);
  const [mode, setMode] = useState<GuidingMode>("pending");
  const modeRef = useRef<GuidingMode>("pending");
  const [cameraStatus, setCameraStatus] = useState<ObstacleCameraStatus>({ kind: "loading", progress: 0 });
  const cameraAnnounced = useRef<"ready" | "error" | null>(null);
  const latestFrame = useRef<{ seen: SeenObject[]; at: number } | null>(null);
  const [seenLine, setSeenLine] = useState<string | null>(null);
  const [visibilityMonitor] = useState(() => new VisibilityMonitor());
  const [visionLow, setVisionLow] = useState(false);
  // The last frame's brightness and detail, shown with the low-vision note so it can be tuned on the phone.
  const [visionNumbers, setVisionNumbers] = useState<{ light: number; detail: number } | null>(null);
  // The USB camera on the glasses, used whenever it's plugged in and open.
  const [glasses, setGlasses] = useState<GlassesState>({ kind: "absent" });
  const glassesController = useRef<GlassesCameraController | null>(null);
  const glassesInUse = glasses.kind === "open";
  // Cue in the background while guiding (2026-11-23): directions continue; the phone
  // camera can't run then, so its detection pauses; the glasses camera keeps going.
  const [cameraPaused, setCameraPausedState] = useState(false);
  const cameraPausedRef = useRef(false);
  const setCameraPaused = (paused: boolean) => {
    cameraPausedRef.current = paused;
    setCameraPausedState(paused);
  };
  const backgrounded = useRef(false);
  // Whether guiding will carry on in the background, shown on screen (and why not).
  const [backgroundLine, setBackgroundLine] = useState<string | null>(null);
  // Android shows permission questions in a window of its own, which makes Cue look
  // "backgrounded" for a moment; that must not stop guiding (found on the phone).
  const askingPermission = useRef(false);
  async function ask(kind: "camera" | "location") {
    askingPermission.current = true;
    try {
      return await askPermission(kind, (line) => speech.speak(line, { interrupt: true }));
    } finally {
      askingPermission.current = false;
    }
  }
  // Door detection (Settings): CLIP's door check alongside obstacle detection.
  const [doorsOn, setDoorsOn] = useState(false);
  const [doorStatus, setDoorStatus] = useState<DoorStatus | null>(null);
  useEffect(() => {
    let cancelled = false;
    void readDoorDetection().then((on) => {
      if (!cancelled) setDoorsOn(on);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  // Navigation step A: real turn-by-turn directions from GPS.
  const guidance = useRef<RouteGuidance | null>(null);
  const [route, setRoute] = useState<GuidanceState | null>(null);
  // The latest direction stays on screen; obstacle alerts can't push it off.
  const [direction, setDirection] = useState<string | null>(null);

  // Obstacles and navigation share one speech queue (SpeechController).
  // 2026-11-23, user's choice "obstacles first": navigation used to cut
  // obstacle alerts off, hold them until they expired, and skip them near a
  // turn, so obstacles were missed. Now every obstacle alert goes before
  // directions (anything but an emergency waits for it); a direction it cuts
  // off, or that waits too long, is said again with the distance as it is
  // then (remindTurn). Detection keeps running throughout.
  function deliverAlert(detected: DetectedAlert) {
    // A frame that finishes after Stop must not be spoken.
    if (modeRef.current !== "camera") return;
    const alertDetail = alertDetailRef.current;
    const formatted = formatAlert(detected, alertDetail);
    const critical = isCriticalHazard(detected);
    const entry: LiveAlert = { ...formatted, time: nowClock(), at: Date.now(), hazard: critical };
    setAlerts((prev) => [entry, ...prev].slice(0, 4));
    activityLog.push({ tone: formatted.tone, title: formatted.title, detail: formatted.sentence, time: entry.time });
    speech.speakAlert(formatted, alertDetail, { critical, priority: "danger" });
  }

  // A direction from the route — shown in its own card above the alerts
  // (obstacles can't push it off), logged, and spoken: turns above routine
  // speech and below hazards. A turn a hazard cuts off is said again with
  // the distance as it is then.
  function deliverDirection(text: string, kind: "turn" | "info") {
    setDirection(text);
    activityLog.push({ tone: "safe", title: kind === "turn" ? "Turn" : "Directions", detail: text, time: nowClock() });
    if (kind === "turn") speech.speak(text, { priority: "turn", automatic: true, maxAgeMs: TURN_MAX_AGE_MS, onInterrupted: remindTurn });
    else speech.speak(text, { automatic: true, maxAgeMs: DIRECTION_MAX_AGE_MS });
  }

  function remindTurn() {
    const reminder = guidance.current?.turnReminder();
    if (reminder) deliverDirection(reminder, "turn");
  }

  function stopRoute() {
    guidance.current?.stop();
    guidance.current = null;
  }

  // PS6: the camera has been too dark, dim or blocked for several frames.
  // Detection can't be trusted, so hand over to SOS: it speaks the warning,
  // counts down to calling the emergency contact, and a 2-second hold
  // there cancels and brings the user back here.
  function onLowVision() {
    if (modeRef.current !== "camera") return;
    // At home a dark room is normal: say so, but never start an emergency call.
    if (obstaclesOnly) {
      speech.speak(mainCopy.detectTooDark, { priority: "danger" });
      return;
    }
    modeRef.current = "pending";
    stopRoute();
    router.replace({ pathname: "/sos", params: { reason: "low-vision", placeId: placeId ?? "" } });
  }

  function onCameraStatus(status: ObstacleCameraStatus) {
    // The glasses camera stopped sending pictures: back to the phone camera
    // (glassesFailed is said), rather than "the camera could not start".
    if (status.kind === "error" && glassesController.current?.current.kind === "open") {
      glassesController.current.reportBroken(status.message);
      return;
    }
    setCameraStatus(status);
    if (status.kind === "ready" && cameraAnnounced.current !== "ready") {
      cameraAnnounced.current = "ready";
      speech.speak(mainCopy.cameraOn);
    } else if (status.kind === "error" && cameraAnnounced.current !== "error") {
      cameraAnnounced.current = "error";
      speech.speak(mainCopy.cameraFailed, { priority: "danger" });
    }
  }

  // Once the camera is allowed, watch for the glasses camera: plugged in →
  // use it; unplugged or broken → the phone camera, said out loud each time.
  useEffect(() => {
    if (mode !== "camera" || !usbCamera) return;
    const controller = new GlassesCameraController(usbCamera, (state, event) => {
      setGlasses(state);
      // In the background only the glasses can see: without them, pause and say so.
      if (backgrounded.current && state.kind !== "open" && state.kind !== "opening") {
        setCameraPaused(true);
        if (event === "disconnected" || event === "failed") speech.speak(mainCopy.backgroundGlassesLost, { priority: "danger" });
        return;
      }
      if (event === "connected") speech.speak(mainCopy.glassesConnected, { priority: "turn" });
      else if (event === "disconnected") speech.speak(mainCopy.glassesDisconnected, { priority: "danger" });
      else if (event === "failed") speech.speak(mainCopy.glassesFailed, { priority: "danger" });
    });
    glassesController.current = controller;
    controller.start();
    return () => {
      controller.stop();
      glassesController.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Voice: "stop guiding" (or "stop navigation", "stop detecting") ends this screen.
  const stopRef = useRef<() => void>(() => {});
  useEffect(() => {
    stopRef.current = stopGuiding;
  });
  useEffect(() => onStopGuidingCommand(() => stopRef.current()), []);

  const chrome = useAppChrome(obstaclesOnly ? "detect" : "guiding", {
    onStopGuiding: () => stopRoute(),
  });

  useEffect(() => {
    let cancelled = false;

    async function startDetect() {
      // Alert detail from the server if it answers; the default otherwise (detection never waits on it).
      const settings = await services.settings.getSettings().catch(() => null);
      if (settings) alertDetailRef.current = settings.alertDetail;
      let cameraAllowed = false;
      if (ObstacleCamera) cameraAllowed = (await ask("camera")) === "granted";
      if (cancelled) return;
      const nextMode: GuidingMode = cameraAllowed ? "camera" : "none";
      modeRef.current = nextMode;
      setMode(nextMode);
      speech.speak(nextMode === "camera" ? mainCopy.detectGoing : mainCopy.cameraUnavailable, { priority: "turn" });
    }

    async function start() {
      if (obstaclesOnly) return startDetect();
      // Places and settings come from the server: say so if they can't be
      // loaded, rather than an unhandled error and a silent screen. (A lost
      // login also opens sign-in, see _layout.tsx.)
      let places: SavedPlaceRecord[];
      let alertDetail: AlertDetail;
      try {
        [places, { alertDetail }] = await Promise.all([services.places.listPlaces(), services.settings.getSettings()]);
      } catch {
        if (!cancelled) speech.speak(mainCopy.guidingLoadFailed, { priority: "danger" });
        return;
      }
      // A saved place, or (step C) one found by search.
      const found = findDestination(places, placeId);
      if (cancelled || !found) return;
      setPlace(found);
      alertDetailRef.current = alertDetail;

      let cameraAllowed = false;
      if (ObstacleCamera) {
        cameraAllowed = (await ask("camera")) === "granted";
      }
      if (cancelled) return;
      const nextMode: GuidingMode = cameraAllowed ? "camera" : "none";
      modeRef.current = nextMode;
      setMode(nextMode);
      // No camera: say so plainly. Nothing is simulated in its place.
      if (nextMode === "none") speech.speak(mainCopy.cameraUnavailable, { priority: "turn" });

      // Directions from the phone's GPS and the Google route.
      const locationAllowed = (await ask("location")) === "granted";
      if (cancelled) return;
      if (!locationAllowed) {
        deliverDirection(routeCopy.locationDenied, "turn");
        return;
      }
      // Keeps directions (and the glasses camera) going if Cue goes to the background.
      askingPermission.current = true;
      const backgroundOn = await backgroundGuiding.start(mainCopy.backgroundNotifyTitle, mainCopy.backgroundNotifyText(found.label));
      askingPermission.current = false;
      setBackgroundLine(backgroundOn ? mainCopy.backgroundOn : mainCopy.backgroundOff(backgroundGuiding.problem() ?? "unknown"));
      if (cancelled) {
        void backgroundGuiding.stop();
        return;
      }
      await startRoute(found);
    }

    async function startRoute(destination: SavedPlaceRecord) {
      const g = new RouteGuidance(
        { label: destination.label, address: destination.addressText, latitude: destination.latitude, longitude: destination.longitude },
        {
          router: services.walkingRouter,
          watchPosition: (onFix) => services.locationProvider.watchPosition(onFix),
          watchHeading: (onHeading) => services.locationProvider.watchHeading(onHeading),
          say: deliverDirection,
          onChange: (state) => {
            setRoute(state);
            if (state.phase === "arrived") setArrived(true);
          },
        },
      );
      guidance.current = g;
      await g.start();
    }

    void start();

    // M2: the prototype has no concept of backgrounding (it's a web demo) —
    // on a real device, guiding only makes sense in the foreground, so
    // losing focus stops it outright rather than letting it run unseen.
    services.keepAwake.activate(KEEP_AWAKE_TAG);
    const unsubscribeLifecycle = services.appLifecycle.addStateListener((state) => {
      // A permission question on screen (Cue's own, or Android's "Allow Cue to access
      // <webcam>?" while the glasses camera opens): not really leaving Cue.
      if (state !== "active" && (askingPermission.current || glassesController.current?.current.kind === "opening")) return;
      // Back on screen after guiding carried on in the background.
      if (state === "active") {
        if (backgrounded.current) {
          backgrounded.current = false;
          if (cameraPausedRef.current && modeRef.current === "camera") speech.speak(mainCopy.backgroundCameraBack, { priority: "turn" });
          setCameraPaused(false);
        }
        return;
      }
      // Guiding with the background service running: keep going (2026-11-23).
      if (!obstaclesOnly && backgroundGuiding.isRunning() && guidance.current) {
        if (backgrounded.current) return;
        backgrounded.current = true;
        const glassesOpen = glassesController.current?.current.kind === "open";
        if (modeRef.current === "camera" && !glassesOpen) setCameraPaused(true);
        const line = modeRef.current !== "camera" ? mainCopy.backgroundDirectionsOnly : glassesOpen ? mainCopy.backgroundGlasses : mainCopy.backgroundNoCamera;
        speech.speak(line, { priority: "danger" });
        return;
      }
      if (modeRef.current !== "pending" || guidance.current) {
        modeRef.current = "pending";
        stopRoute();
        speech.speak(obstaclesOnly ? mainCopy.detectBackgrounded : mainCopy.guidingBackgrounded, { priority: "danger" });
        router.replace("/home");
      }
    });

    return () => {
      cancelled = true;
      modeRef.current = "pending";
      stopRoute();
      // Leaving by any route (back, a tab, SOS): nothing from the camera or route is said afterwards.
      speech.cancelAutomatic();
      void backgroundGuiding.stop();
      unsubscribeLifecycle();
      services.keepAwake.deactivate(KEEP_AWAKE_TAG);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placeId]);

  const lastAlert = alerts[0];
  const voiceState = arrived ? "arrived" : lastAlert ? "speaking" : "listening";
  const voiceTitle = arrived ? "Arrived" : lastAlert ? "Speaking" : "Listening";
  const voiceDetail = obstaclesOnly ? mainCopy.detectStatus : place ? `Guiding to ${place.label}.` : "Guiding.";
  // Only the route service's own figures; nothing before a route arrives.
  const etaLine = arrived
    ? "Arrived"
    : route?.remainingMeters != null
      ? `${spokenDistance(route.remainingMeters)}${route.remainingSeconds != null ? ` · ${spokenMinutes(route.remainingSeconds)}` : ""}`
      : "";

  // Repeat: a hazard from the last few seconds again; otherwise, on a
  // route, where things stand ("200 metres to Office. Next, turn right…").
  function repeatLast() {
    const status = guidance.current?.status();
    if (status && !(lastAlert?.hazard && Date.now() - lastAlert.at < REPEAT_HAZARD_MS)) {
      speech.speak(status, { interrupt: true });
      return;
    }
    speech.speak(lastAlert ? mainCopy.repeating(lastAlert.title, lastAlert.sentence) : mainCopy.nothingToRepeat, { interrupt: true });
  }

  function describeAhead() {
    if (modeRef.current === "camera") {
      const frame = latestFrame.current;
      if (!frame || Date.now() - frame.at > MAX_FRAME_AGE_MS) {
        speech.speak(mainCopy.cameraStarting, { interrupt: true });
        return;
      }
      const items = describeScene(frame.seen);
      speech.speak(
        items.length ? mainCopy.inView(items.map((o) => mainCopy.inViewItem(o.spoken, o.direction, o.distanceFeet))) : mainCopy.nothingRecognised,
        { interrupt: true },
      );
      return;
    }
    speech.speak(mainCopy.cameraUnavailableDescribe, { interrupt: true });
  }

  // PS7: SOS from navigation returns to navigation after the call (a
  // 3-second hold there), so it carries the place, and guiding stops while
  // the emergency screen is up rather than talking over it.
  function callEmergencyContact() {
    modeRef.current = "pending";
    stopRoute();
    router.replace({ pathname: "/sos", params: { placeId: placeId ?? "" } });
  }

  function stopGuiding() {
    // Stop means stop now: the camera loop and glasses camera are released
    // (mode "pending" unmounts them), and obstacle alerts or directions still
    // waiting to be spoken are dropped, before "stopped" is said.
    modeRef.current = "pending";
    setMode("pending");
    stopRoute();
    speech.cancelAutomatic();
    void backgroundGuiding.stop();
    speech.speak(obstaclesOnly ? mainCopy.detectStopped : mainCopy.guidingStopped, { interrupt: true });
    router.replace("/home");
  }

  // M3: tap/swipe/hold on the non-interactive part of the screen (below the
  // gesture area is the alerts list and the visible Repeat/Stop buttons,
  // which keep their own normal touch handling — PanResponder only claims a
  // touch here when no nested Pressable already has). A hold routes to the
  // existing SOS screen rather than duplicating its arm/countdown machine.
  const gestureHandlers = useRef({ tap: repeatLast, swipe: describeAhead, hold: callEmergencyContact });
  useEffect(() => {
    gestureHandlers.current = { tap: repeatLast, swipe: describeAhead, hold: callEmergencyContact };
  });
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gestureResolved = useRef(false);

  // PanResponder.create's own documented pattern (reactnative.dev/docs/
  // panresponder) is exactly this: build it once, its callbacks fire later
  // from the native gesture system, never during render. The refs above are
  // only ever touched from inside those callbacks, but react-hooks/refs
  // can't verify that statically since the closures are formed here.
  // eslint-disable-next-line react-hooks/refs
  const [panResponder] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        gestureResolved.current = false;
        holdTimer.current = setTimeout(() => {
          gestureResolved.current = true;
          gestureHandlers.current.hold();
        }, GESTURE_HOLD_MS);
      },
      onPanResponderMove: (_evt: GestureResponderEvent, gs) => {
        if (gestureResolved.current) return;
        if (Math.abs(gs.dx) > GESTURE_SWIPE_THRESHOLD_PX && Math.abs(gs.dx) > Math.abs(gs.dy)) {
          gestureResolved.current = true;
          if (holdTimer.current) {
            clearTimeout(holdTimer.current);
            holdTimer.current = null;
          }
          gestureHandlers.current.swipe();
        }
      },
      onPanResponderRelease: () => {
        if (holdTimer.current) {
          clearTimeout(holdTimer.current);
          holdTimer.current = null;
        }
        if (!gestureResolved.current) gestureHandlers.current.tap();
      },
      onPanResponderTerminate: () => {
        if (holdTimer.current) {
          clearTimeout(holdTimer.current);
          holdTimer.current = null;
        }
      },
    }),
  );

  return (
    <AppShell {...chrome} scroll={false}>
      <View style={{ flex: 1, gap: 16 }}>
        <View
          testID="guiding-gesture-area"
          accessible
          // A label that doesn't change with every alert: TalkBack re-reads
          // the focused element when its label changes, over Cue's voice.
          accessibilityLabel={arrived ? `Arrived. ${voiceDetail}` : voiceDetail}
          accessibilityActions={[
            { name: "repeat", label: setupCopy.gestureDefs.tap.detail },
            { name: "describeAhead", label: setupCopy.gestureDefs.swipe.detail },
            { name: "callEmergencyContact", label: setupCopy.gestureDefs.hold.detail },
          ]}
          onAccessibilityAction={(event) => {
            if (event.nativeEvent.actionName === "repeat") repeatLast();
            else if (event.nativeEvent.actionName === "describeAhead") describeAhead();
            else if (event.nativeEvent.actionName === "callEmergencyContact") callEmergencyContact();
          }}
          {...panResponder.panHandlers}
        >
          <VoiceStatus state={voiceState} title={voiceTitle} detail={voiceDetail} />
        </View>

        {mode === "camera" && ObstacleCamera ? (
          <View style={{ gap: 6 }}>
            <ObstacleCamera
              active={!cameraPaused}
              source={glassesInUse ? "glasses" : "phone"}
              style={{ height: CAMERA_PREVIEW_HEIGHT }}
              onObstacle={deliverAlert}
              doors={doorsOn}
              onDoor={(direction) => deliverAlert({ kind: "obstacle", label: "Door", direction })}
              onDoorStatus={setDoorStatus}
              onFrame={(seen, at) => {
                latestFrame.current = { seen, at };
                const items = describeScene(seen);
                setSeenLine(
                  items.length
                    ? mainCopy.cameraSees(items.map((o) => mainCopy.inViewItem(o.spoken, o.direction, o.distanceFeet)))
                    : mainCopy.cameraSeesNothing,
                );
              }}
              onStatus={onCameraStatus}
              onVisibility={(reading, at) => {
                const warn = visibilityMonitor.push(reading.visibility, at);
                setVisionLow(visibilityMonitor.low);
                if (visibilityMonitor.low) setVisionNumbers({ light: Math.round(reading.meanLuma), detail: Math.round(reading.spread) });
                if (warn) onLowVision();
              }}
            />
            <Text
              testID="guiding-camera-status"
              style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.sm, color: colors.text.muted }}
            >
              {cameraStatus.kind === "error"
                ? `${mainCopy.cameraFailed} (${cameraStatus.message})`
                : cameraStatus.kind === "loading"
                  ? mainCopy.cameraLoading(Math.round(cameraStatus.progress * 100))
                  : glasses.kind === "open"
                    ? mainCopy.glassesOn(glasses.name)
                    : mainCopy.cameraOn}
            </Text>
            {doorsOn && doorStatus ? (
              <Text testID="guiding-door-status" style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.sm, color: colors.text.muted }}>
                {doorStatus.kind === "loading"
                  ? mainCopy.doorsLoading(Math.round(doorStatus.progress * 100))
                  : doorStatus.kind === "error"
                    ? mainCopy.doorsFailed(doorStatus.message)
                    : mainCopy.doorsReady(doorStatus.lastScore)}
              </Text>
            ) : null}
            {visionLow && cameraStatus.kind === "ready" ? (
              <Text
                testID="guiding-camera-vision-low"
                style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.sm, fontWeight: typography.fontWeight.bold, color: colors.text.muted }}
              >
                {mainCopy.cameraVisionLow}
                {visionNumbers ? ` (light ${visionNumbers.light}, detail ${visionNumbers.detail})` : ""}
              </Text>
            ) : null}
            {seenLine && cameraStatus.kind === "ready" ? (
              <Text
                testID="guiding-camera-seen"
                // Changes every second; Cue speaks what matters, so TalkBack skips it.
                importantForAccessibility="no"
                accessibilityElementsHidden
                style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.sm, color: colors.text.muted }}
              >
                {seenLine}
              </Text>
            ) : null}
          </View>
        ) : null}

        {/* Directions and alerts change all the time: they scroll in the
            space that is left, so Repeat and Stop never move. */}
        <ScrollView testID="guiding-feed" style={{ flex: 1 }} contentContainerStyle={{ gap: 16 }}>
          {backgroundLine && !obstaclesOnly ? (
            <Text testID="guiding-background" style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.sm, color: colors.text.muted }}>
              {backgroundLine}
            </Text>
          ) : null}
          {direction ? (
            <View testID="guiding-direction">
              <StatusAlert tone="safe" title="Directions" detail={direction} onPress={() => speech.speak(guidance.current?.status() ?? direction, { interrupt: true })} />
            </View>
          ) : null}

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text
              style={{
                fontFamily: typography.fontFamily.body,
                fontWeight: typography.fontWeight.bold,
                fontSize: typography.fontSize.xs,
                letterSpacing: 1.5,
                textTransform: "uppercase",
                color: colors.tealRamp[800],
              }}
            >
              Live alerts
            </Text>
            <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.sm, color: colors.text.muted }}>{etaLine}</Text>
          </View>

          {alerts.map((alert, i) => (
            <StatusAlert
              key={`${alert.title}-${i}`}
              tone={alert.tone}
              title={alert.title}
              detail={alert.sentence}
              onPress={() => speech.speak(mainCopy.replaying(alert.title, alert.sentence))}
            />
          ))}

          {alerts.length === 0 ? (
            <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, color: colors.text.muted }}>
              {mode === "camera" ? (glassesInUse ? mainCopy.glassesWaitingHint : mainCopy.cameraWaitingHint) : mode === "none" ? mainCopy.cameraUnavailable : ""}
            </Text>
          ) : null}
        </ScrollView>

        <View testID="guiding-controls" style={{ flexDirection: "row", gap: 12, flexShrink: 0 }}>
          <View style={{ flex: 1 }}>
            <Button tone="primary" size="lg" fullWidth icon="rotate-ccw" onPress={repeatLast}>
              Repeat
            </Button>
          </View>
          <View style={{ flex: 1 }}>
            <Button tone="danger" size="lg" fullWidth icon="square" onPress={stopGuiding}>
              Stop
            </Button>
          </View>
        </View>
      </View>
    </AppShell>
  );
}
