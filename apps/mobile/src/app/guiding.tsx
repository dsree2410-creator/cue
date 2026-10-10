import { useEffect, useRef, useState } from "react";
import { PanResponder, Text, View, type GestureResponderEvent } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { StatusAlert } from "@/components/ds/StatusAlert.tsx";
import { VoiceStatus } from "@/components/ds/VoiceStatus.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { activityLog, nowClock } from "@/state/activityLog.ts";
import { formatAlert, type DetectedAlert, type FormattedAlert } from "@/speech/formatAlert.ts";
import type { SavedPlaceRecord } from "@/services/contracts/backend.ts";
import type { AlertDetail } from "@cue/shared";
import { placeDetail } from "./places.tsx";
import { mainCopy, setupCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";
import { loadObstacleCamera } from "@/features/guiding/loadObstacleCamera.ts";
import type { ObstacleCameraStatus } from "@/features/guiding/ObstacleCamera.tsx";
import { describeScene, type SeenObject } from "@/services/perception/obstacles.ts";
import { VisibilityMonitor } from "@/services/perception/visibility.ts";
import { RouteGuidance, type GuidanceState } from "@/features/navigation/RouteGuidance.ts";
import { PracticeWalk, practiceStart } from "@/features/navigation/practiceWalk.ts";
import { getPracticeWalk } from "@/features/navigation/practiceSetting.ts";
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
/** A direction not spoken within this long (a hazard was talking) is dropped, not said late. */
const DIRECTION_MAX_AGE_MS = 15000;

// "camera": real on-device detection (a Cue build with the native model
// runtime and camera permission). "demo": the scripted prototype alerts —
// Expo Go, Jest, or no camera permission. "pending": still deciding.
type GuidingMode = "pending" | "camera" | "demo";

export default function GuidingScreen() {
  const speech = useSpeechController();
  const { placeId } = useLocalSearchParams<{ placeId?: string }>();

  const [place, setPlace] = useState<SavedPlaceRecord | null>(null);
  const [alerts, setAlerts] = useState<LiveAlert[]>([]);
  const [arrived, setArrived] = useState(false);
  const [glassesOn, setGlassesOn] = useState(services.glasses.getState() === "connected");
  const alertDetailRef = useRef<AlertDetail>("normal");
  const spatialToneRef = useRef(false);
  const [ObstacleCamera] = useState(loadObstacleCamera);
  const [mode, setMode] = useState<GuidingMode>("pending");
  const modeRef = useRef<GuidingMode>("pending");
  const [cameraStatus, setCameraStatus] = useState<ObstacleCameraStatus>({ kind: "loading", progress: 0 });
  const cameraAnnounced = useRef<"ready" | "error" | null>(null);
  const latestFrame = useRef<{ seen: SeenObject[]; at: number } | null>(null);
  const [seenLine, setSeenLine] = useState<string | null>(null);
  const [visibilityMonitor] = useState(() => new VisibilityMonitor());
  const [visionLow, setVisionLow] = useState(false);
  // Navigation step A: real turn-by-turn directions from GPS.
  const guidance = useRef<RouteGuidance | null>(null);
  const [route, setRoute] = useState<GuidanceState | null>(null);
  // The latest direction stays on screen; obstacle alerts can't push it off.
  const [direction, setDirection] = useState<string | null>(null);

  function deliverAlert(detected: DetectedAlert) {
    const alertDetail = alertDetailRef.current;
    const formatted = formatAlert(detected, alertDetail);
    const entry: LiveAlert = { ...formatted, time: nowClock(), at: Date.now(), hazard: formatted.tone === "danger" || formatted.tone === "warning" };
    setAlerts((prev) => [entry, ...prev].slice(0, 4));
    activityLog.push({ tone: formatted.tone, title: formatted.title, detail: formatted.sentence, time: entry.time });
    speech.speakAlert(formatted, alertDetail, { spatialTone: spatialToneRef.current });
    if (formatted.kind === "arriving") setArrived(true);
  }

  // Step A: a direction from the route — shown in its own card above the
  // alerts (obstacles can't push it off), logged, and spoken below hazards
  // (a hazard interrupts it; a stale one is dropped).
  function deliverDirection(text: string, kind: "turn" | "info") {
    setDirection(text);
    activityLog.push({ tone: "safe", title: kind === "turn" ? "Turn" : "Directions", detail: text, time: nowClock() });
    speech.speak(text, { maxAgeMs: DIRECTION_MAX_AGE_MS });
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
    modeRef.current = "pending";
    services.detection.stopGuiding();
    stopRoute();
    router.replace({ pathname: "/sos", params: { reason: "low-vision", placeId: placeId ?? "" } });
  }

  function onCameraStatus(status: ObstacleCameraStatus) {
    setCameraStatus(status);
    if (status.kind === "ready" && cameraAnnounced.current !== "ready") {
      cameraAnnounced.current = "ready";
      speech.speak(mainCopy.cameraOn);
    } else if (status.kind === "error" && cameraAnnounced.current !== "error") {
      cameraAnnounced.current = "error";
      speech.speak(mainCopy.cameraFailed, { priority: "danger" });
    }
  }

  const chrome = useAppChrome("guiding", {
    onStopGuiding: () => services.detection.stopGuiding(),
  });

  useEffect(() => {
    let cancelled = false;

    async function start() {
      const places = await services.places.listPlaces();
      // A saved place, or (step C) one found by search.
      const found = findDestination(places, placeId);
      if (cancelled || !found) return;
      setPlace(found);

      const { alertDetail, spatialTone } = await services.settings.getSettings();
      alertDetailRef.current = alertDetail;
      spatialToneRef.current = spatialTone;

      let cameraAllowed = false;
      if (ObstacleCamera) {
        const status = await services.permissions.getCameraStatus();
        cameraAllowed = status === "granted" || (await services.permissions.requestCamera()) === "granted";
      }
      if (cancelled) return;
      const nextMode: GuidingMode = cameraAllowed ? "camera" : "demo";
      modeRef.current = nextMode;
      setMode(nextMode);

      // Step A: directions from the phone's GPS (or a practice walk).
      const locationStatus = await services.permissions.getLocationStatus();
      const locationAllowed = locationStatus === "granted" || (await services.permissions.requestLocation()) === "granted";
      if (cancelled) return;
      if (locationAllowed) await startRoute(found);
      else if (nextMode === "camera") deliverDirection(routeCopy.locationDenied, "info");
      if (cancelled) return;

      // P5: the camera only ever produces "obstacle" alerts. The scripted
      // demo (path clear, turn right, arriving...) is not mixed in, so
      // nothing the user hears in camera mode is made up — and it never
      // plays alongside real directions.
      if (nextMode === "demo" && !guidance.current) services.detection.startGuiding(deliverAlert, () => {});
    }

    async function startRoute(destination: SavedPlaceRecord) {
      const practice = (await getPracticeWalk())
        ? new PracticeWalk(practiceStart(await services.locationProvider.getCurrentPosition({ maxWaitMs: 8000, goodEnoughMeters: 30 }).catch(() => destination), destination))
        : null;
      if (cancelled) return;
      const g = new RouteGuidance(
        { label: destination.label, latitude: destination.latitude, longitude: destination.longitude },
        {
          router: services.walkingRouter,
          watchPosition: (onFix) => (practice ? practice.watchPosition(onFix) : services.locationProvider.watchPosition(onFix)),
          watchHeading: (onHeading) => services.locationProvider.watchHeading(onHeading),
          say: deliverDirection,
          onRoute: (r) => practice?.follow(r),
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
    const unsubscribe = services.glasses.subscribe((state) => setGlassesOn(state === "connected"));

    // M2: the prototype has no concept of backgrounding (it's a web demo) —
    // on a real device, guiding only makes sense in the foreground, so
    // losing focus stops it outright rather than letting it run unseen.
    services.keepAwake.activate(KEEP_AWAKE_TAG);
    const unsubscribeLifecycle = services.appLifecycle.addStateListener((state) => {
      if (state !== "active" && (services.detection.isGuiding() || modeRef.current === "camera" || guidance.current)) {
        modeRef.current = "pending";
        services.detection.stopGuiding();
        stopRoute();
        speech.speak(mainCopy.guidingBackgrounded, { priority: "danger" });
        router.replace("/home");
      }
    });

    return () => {
      cancelled = true;
      stopRoute();
      unsubscribe();
      unsubscribeLifecycle();
      services.keepAwake.deactivate(KEEP_AWAKE_TAG);
      services.detection.stopGuiding();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placeId]);

  const lastAlert = alerts[0];
  const voiceState = !glassesOn ? "muted" : arrived ? "arrived" : lastAlert ? "speaking" : "listening";
  const voiceTitle = !glassesOn ? "Guiding stopped" : arrived ? "Arrived" : lastAlert ? "Speaking" : "Listening";
  const voiceDetail = !glassesOn ? "Glasses disconnected. Use your cane." : place ? `Guiding to ${place.label}.` : "Guiding.";
  const etaLine = arrived
    ? "Arrived"
    : route?.remainingMeters != null
      ? `${spokenDistance(route.remainingMeters)}${route.remainingSeconds != null ? ` · ${spokenMinutes(route.remainingSeconds)}` : ""}`
      : place && !route && !place.id.startsWith("search:") // a searched place has no stored walk time
        ? (placeDetail(place).split("·").pop()?.trim() ?? "")
        : "";

  // Repeat: a hazard from the last few seconds again; otherwise, on a
  // route, where things stand ("200 metres to Office. Next, turn right…").
  function repeatLast() {
    const status = guidance.current?.status();
    if (status && !(lastAlert?.hazard && Date.now() - lastAlert.at < REPEAT_HAZARD_MS)) {
      speech.speak(status);
      return;
    }
    speech.speak(lastAlert ? mainCopy.repeating(lastAlert.title, lastAlert.sentence) : mainCopy.nothingToRepeat);
  }

  function describeAhead() {
    if (modeRef.current === "camera") {
      const frame = latestFrame.current;
      if (!frame || Date.now() - frame.at > MAX_FRAME_AGE_MS) {
        speech.speak(mainCopy.cameraStarting);
        return;
      }
      const items = describeScene(frame.seen);
      speech.speak(
        items.length ? mainCopy.inView(items.map((o) => mainCopy.inViewItem(o.spoken, o.direction, o.distanceFeet))) : mainCopy.nothingRecognised,
      );
      return;
    }
    const formatted = formatAlert(services.detection.describeAhead(), alertDetailRef.current);
    speech.speak(mainCopy.replaying(formatted.title, formatted.sentence));
  }

  // PS7: SOS from navigation returns to navigation after the call (a
  // 3-second hold there), so it carries the place, and guiding stops while
  // the emergency screen is up rather than talking over it.
  function callEmergencyContact() {
    modeRef.current = "pending";
    services.detection.stopGuiding();
    stopRoute();
    router.replace({ pathname: "/sos", params: { placeId: placeId ?? "" } });
  }

  function stopGuiding() {
    modeRef.current = "pending";
    services.detection.stopGuiding();
    stopRoute();
    speech.speak(mainCopy.guidingStopped);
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
          accessibilityLabel={`${voiceTitle}. ${voiceDetail}`}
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
              active={glassesOn}
              style={{ height: CAMERA_PREVIEW_HEIGHT }}
              onObstacle={deliverAlert}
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
                  : mainCopy.cameraOn}
            </Text>
            {visionLow && cameraStatus.kind === "ready" ? (
              <Text
                testID="guiding-camera-vision-low"
                style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.sm, fontWeight: typography.fontWeight.bold, color: colors.text.muted }}
              >
                {mainCopy.cameraVisionLow}
              </Text>
            ) : null}
            {seenLine && cameraStatus.kind === "ready" ? (
              <Text
                testID="guiding-camera-seen"
                style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.sm, color: colors.text.muted }}
              >
                {seenLine}
              </Text>
            ) : null}
          </View>
        ) : null}

        {direction ? (
          <View testID="guiding-direction">
            <StatusAlert tone="safe" title="Directions" detail={direction} onPress={() => speech.speak(guidance.current?.status() ?? direction)} />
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
            {mode === "camera" ? mainCopy.cameraWaitingHint : "Listening to the path. The first alert arrives in a moment."}
          </Text>
        ) : null}

        <View style={{ marginTop: "auto", flexDirection: "row", gap: 12 }}>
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
