import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Icon } from "@/components/ds/Icon.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { useReducedMotion } from "@/theme/useReducedMotion.ts";
import { services } from "@/services/container.ts";
import type { EmergencyContactRecord } from "@/services/contracts/backend.ts";
import {
  DOUBLE_TAP_MS,
  cancelToArmed,
  holdMsFor,
  nextContactIndex,
  nextSelectionIndex,
  startCountdown,
  tickCountdown,
  type SosPhase,
} from "@/state/sosMachine.ts";
import { sosCopy } from "@/copy/index.ts";
import type { Destination } from "@/copy/sos.ts";
import { typography } from "@/theme/typography.ts";
import { duration } from "@/theme/motion.ts";
import { SOS_FOCUS_INNER, SOS_FOCUS_OUTER, SOS_PANEL_BG, SOS_TEXT } from "@/features/sos/sosTheme.ts";
import { snoozeLowVisionWarnings } from "@/services/perception/visibility.ts";

const COUNTDOWN_TICK_MS = 1000;
/** If the warning's end is never reported (TTS failure), start the countdown anyway after this long. */
const LOW_VISION_WARNING_MAX_MS = 12_000;

export default function SosScreen() {
  const speech = useSpeechController();
  const reducedMotion = useReducedMotion();
  // PS6: opened by Guiding because the camera can't see. The call then
  // starts on its own, and a 2-second hold cancels back to navigation.
  const { reason, placeId } = useLocalSearchParams<{ reason?: string; placeId?: string }>();
  const lowVision = reason === "low-vision";
  // PS7: where a 3-second hold after the call goes. Opened from Guiding
  // (low vision, or the hold gesture there) → back to navigation; anywhere
  // else (Home's emergency button) → Home.
  const destination: Destination = placeId ? "navigation" : "home";

  // Highest priority first (PS7). `contact` is priority 1 (null: none set).
  // `callIndex` is who will be called, or is being called: priority 1 to
  // start, moved on by a double-tap before the call (PS8) or during it.
  const [contacts, setContacts] = useState<EmergencyContactRecord[] | undefined>(undefined);
  const contact = contacts === undefined ? undefined : (contacts[0] ?? null);
  const [callIndex, setCallIndex] = useState(0);
  const callIndexRef = useRef(0);
  const lastTapAt = useRef(0);
  // Releasing a completed hold also fires a "press"; it must not count as a tap.
  const holdFired = useRef(false);
  const ignoreTapsUntil = useRef(0);
  const [phase, setPhase] = useState<SosPhase>({ kind: "armed" });
  const [scale] = useState(() => new Animated.Value(1));
  const [opacity] = useState(() => new Animated.Value(0.5));
  const [focused, setFocused] = useState(false);

  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const phaseRef = useRef<SosPhase>(phase);
  useEffect(() => {
    phaseRef.current = phase;
    callIndexRef.current = callIndex;
  });
  const countdownTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const chrome = useAppChrome("sos", { sosState: phase.kind });

  // The contacts come from the server. If they can't be loaded, say so
  // (before, the screen silently did nothing on a hold), and try again when
  // asked or when Cue comes back to the foreground.
  const [loadFailed, setLoadFailed] = useState(false);
  const contactsRef = useRef(contacts);
  useEffect(() => {
    contactsRef.current = contacts;
  });
  const loading = useRef(false);
  function loadContacts(): Promise<void> {
    if (loading.current) return Promise.resolve();
    loading.current = true;
    return services.emergencyContact
      .listContacts()
      .then(
        (list) => {
          setLoadFailed(false);
          setContacts(list);
          if (list.length === 0) speech.speak(sosCopy.noContactExplanation, { priority: "emergency" });
        },
        () => {
          setLoadFailed(true);
          speech.speak(sosCopy.loadFailed, { priority: "emergency" });
        },
      )
      .finally(() => {
        loading.current = false;
      });
  }
  useEffect(() => {
    void loadContacts();
    const unsubscribe = services.appLifecycle.addStateListener((state) => {
      if (state === "active" && contactsRef.current === undefined) void loadContacts();
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function goBack() {
    if (placeId) router.replace({ pathname: "/guiding", params: { placeId } });
    else router.replace("/home");
  }

  function callContact(i: number) {
    const c = contacts?.[i];
    if (!c) return;
    setCallIndex(i);
    callIndexRef.current = i;
    speech.speak(i === 0 ? sosCopy.spokenCalling(c.name) : sosCopy.spokenCallingPriority(c.name, i + 1), { priority: "emergency" });
    void services.dialer.callNumber(c.phoneE164);
  }

  /** Double-tap while calling: the next contact by priority. */
  function callNext() {
    const next = nextContactIndex(callIndexRef.current, contacts?.length ?? 0);
    if (next === null) speech.speak(sosCopy.spokenNoMore(destination), { priority: "emergency" });
    else callContact(next);
  }

  /** Double-tap before any call (PS8): switch who will be called. */
  function selectNext() {
    const next = nextSelectionIndex(callIndexRef.current, contacts?.length ?? 0);
    if (next === null || !contacts) {
      speech.speak(sosCopy.spokenOnlyOne, { priority: "emergency" });
      return;
    }
    setCallIndex(next);
    callIndexRef.current = next;
    speech.speak(sosCopy.spokenSelected(contacts[next]!.name, next + 1), { priority: "emergency" });
  }

  /** 3-second hold while calling: leave the emergency screen. */
  function leave() {
    speech.speak(sosCopy.spokenLeaving(destination), { priority: "emergency" });
    goBack();
  }

  function cancelLowVisionCall() {
    // Declined: don't ask again for a while, or a dark room would loop the
    // user straight back here.
    snoozeLowVisionWarnings();
    speech.speak(sosCopy.lowVision.spokenCancelled, { priority: "emergency" });
    goBack();
  }

  // Low-vision entry: speak the warning first, then start the countdown.
  useEffect(() => {
    if (!lowVision || contact === undefined) return;
    if (contact === null) {
      snoozeLowVisionWarnings();
      speech.speak(sosCopy.lowVision.spokenNoContact, { priority: "emergency" });
      goBack();
      return;
    }
    let done = false;
    const begin = () => {
      if (done) return;
      done = true;
      clearTimeout(fallback);
      const from = sosCopy.lowVision.countdownStart;
      setPhase((current) => (current.kind === "armed" ? startCountdown(from) : current));
      // The user may have switched contact while the warning played.
      const chosen = contacts?.[callIndexRef.current] ?? contact;
      speech.speak(sosCopy.lowVision.spokenCountdown(chosen.name, from), { priority: "emergency" });
    };
    const fallback = setTimeout(begin, LOW_VISION_WARNING_MAX_MS);
    speech.speak(sosCopy.lowVision.spokenWarning(contact.name), { priority: "emergency", onDone: begin });
    return () => {
      done = true;
      clearTimeout(fallback);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lowVision, contact]);

  useEffect(() => {
    if (reducedMotion) {
      // "Remove animations": no pulse at all — park the ring invisible behind the disc.
      scale.stopAnimation();
      opacity.stopAnimation();
      scale.setValue(1);
      opacity.setValue(0);
      return;
    }
    scale.setValue(1);
    opacity.setValue(0.5);
    const loop = Animated.loop(
      Animated.parallel([
        Animated.timing(scale, { toValue: 1.9, duration: duration.pulse, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0, duration: duration.pulse, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, scale, opacity]);

  useEffect(() => {
    if (phase.kind !== "counting") {
      if (countdownTimer.current) {
        clearInterval(countdownTimer.current);
        countdownTimer.current = null;
      }
      return;
    }
    countdownTimer.current = setInterval(() => {
      setPhase((current) => tickCountdown(current));
    }, COUNTDOWN_TICK_MS);
    return () => {
      if (countdownTimer.current) {
        clearInterval(countdownTimer.current);
        countdownTimer.current = null;
      }
    };
  }, [phase.kind]);

  // The countdown ended: call whoever is selected (priority 1 unless the
  // user switched with a double-tap first).
  useEffect(() => {
    if (phase.kind !== "calling" || !contact) return;
    const i = callIndexRef.current;
    const chosen = contacts?.[i] ?? contact;
    speech.speak(i === 0 ? sosCopy.spokenCalling(chosen.name) : sosCopy.spokenCallingPriority(chosen.name, i + 1), { priority: "emergency" });
    void services.dialer.callNumber(chosen.phoneE164);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase.kind]);

  // The phone's dialer covers Cue during the call. When the user comes back,
  // say what they can do now.
  useEffect(() => {
    return services.appLifecycle.addStateListener((state) => {
      if (state !== "active" || phaseRef.current.kind !== "calling" || !contacts) return;
      const next = nextContactIndex(callIndexRef.current, contacts.length);
      speech.speak(sosCopy.spokenBackInCue(next === null ? null : contacts[next]!.name, destination), { priority: "emergency" });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contacts, destination]);

  function handlePress() {
    if (!contact) return;
    const now = Date.now();
    if (now < ignoreTapsUntil.current) return;
    if (now - lastTapAt.current <= DOUBLE_TAP_MS) {
      lastTapAt.current = 0;
      if (phase.kind === "calling") callNext();
      else selectNext();
    } else {
      lastTapAt.current = now;
    }
  }

  function handlePressIn() {
    if (!contact) return;
    const atPress = phase;
    holdTimer.current = setTimeout(() => {
      holdFired.current = true;
      lastTapAt.current = 0;
      const current = phaseRef.current;
      if (current.kind === "calling") {
        // Only a hold that began after the call started means "leave".
        if (atPress.kind === "calling") leave();
        return;
      }
      if (lowVision) {
        cancelLowVisionCall();
        return;
      }
      if (phase.kind === "armed") {
        setPhase(startCountdown());
        speech.speak(sosCopy.spokenArmCountdown((contacts?.[callIndexRef.current] ?? contact).name), { priority: "emergency" });
      } else if (phase.kind === "counting") {
        setPhase(cancelToArmed());
        speech.speak(sosCopy.spokenCancelled);
      }
    }, holdMsFor(phase));
  }

  function handlePressOut() {
    if (holdTimer.current) {
      clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
    if (holdFired.current) {
      holdFired.current = false;
      // The press event that follows this release is not a tap.
      ignoreTapsUntil.current = Date.now() + 150;
    }
  }

  const calledName = contacts?.[callIndex]?.name ?? contact?.name ?? "your contact";
  // Before the call, the headline names whoever is selected (PS8).
  const contactName = calledName;
  const selectionIndex = nextSelectionIndex(callIndex, contacts?.length ?? 0);
  const selectionLine =
    phase.kind !== "calling" && selectionIndex !== null && contacts
      ? sosCopy.selection.line(callIndex + 1, contacts.length, contacts[selectionIndex]!.name)
      : null;
  const nextIndex = nextContactIndex(callIndex, contacts?.length ?? 0);
  const nextName = nextIndex === null ? null : (contacts?.[nextIndex]?.name ?? null);
  const headline =
    phase.kind === "calling"
      ? sosCopy.headline.calling(calledName)
      : phase.kind === "counting"
        ? sosCopy.headline.counting(contactName, phase.count)
        : lowVision
          ? sosCopy.lowVision.headline
          : sosCopy.headline.idle(contactName);
  const detail =
    phase.kind === "calling"
      ? `${nextName ? sosCopy.calling.next(nextName) : sosCopy.calling.noMore} ${sosCopy.calling.leave(destination)}`
      : phase.kind === "counting"
        ? sosCopy.detail.counting
        : lowVision
          ? sosCopy.lowVision.detail(contactName)
          : sosCopy.detail.idle;
  const holdLabel =
    phase.kind === "calling"
      ? sosCopy.holdLabel.calling
      : phase.kind === "counting"
        ? sosCopy.holdLabel.counting
        : lowVision
          ? sosCopy.lowVision.holdLabel
          : sosCopy.holdLabel.idleOrArmed;

  if (contact === null || (contact === undefined && loadFailed)) {
    const failed = contact === undefined;
    return (
      <AppShell {...chrome} scroll={false}>
        <View
          testID={failed ? "sos-panel-failed" : "sos-panel-empty"}
          style={{ flex: 1, borderRadius: 20, backgroundColor: SOS_PANEL_BG, alignItems: "center", justifyContent: "center", gap: 16, padding: 24 }}
        >
          <Icon name="phone" size={40} color={SOS_TEXT} />
          <Text style={{ fontFamily: typography.fontFamily.body, fontSize: 17, lineHeight: 17 * 1.5, color: SOS_TEXT, textAlign: "center" }}>
            {failed ? sosCopy.loadFailed : sosCopy.noContactExplanation}
          </Text>
          {failed ? (
            <Button tone="primary" size="lg" fullWidth onPress={() => void loadContacts()}>
              {sosCopy.tryAgain}
            </Button>
          ) : (
            <Button tone="primary" size="lg" fullWidth onPress={() => router.push("/emergencyContact")}>
              {sosCopy.addContact}
            </Button>
          )}
        </View>
      </AppShell>
    );
  }

  return (
    <AppShell {...chrome} scroll={false}>
      <Pressable
        testID="sos-target"
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        accessibilityRole="button"
        accessibilityLabel={`${headline}. ${detail}${selectionLine ? ` ${selectionLine}` : ""}`}
        // With TalkBack on, a double-tap is how anything is pressed, so the
        // calling-phase gestures are also offered as actions.
        accessibilityActions={
          phase.kind === "calling"
            ? [
                ...(nextName ? [{ name: "callNext", label: sosCopy.calling.actionNext(nextName) }] : []),
                { name: "leave", label: sosCopy.calling.actionLeave(destination) },
              ]
            : [
                ...(selectionIndex !== null && contacts ? [{ name: "nextContact", label: sosCopy.selection.action(contacts[selectionIndex]!.name) }] : []),
                ...(lowVision ? [{ name: "cancel", label: sosCopy.lowVision.holdLabel }] : []),
              ]
        }
        onAccessibilityAction={(event) => {
          const action = event.nativeEvent.actionName;
          if (action === "callNext") callNext();
          else if (action === "nextContact" && phaseRef.current.kind !== "calling") selectNext();
          else if (action === "leave") leave();
          else if (action === "cancel" && phaseRef.current.kind !== "calling") cancelLowVisionCall();
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        // The full red panel (prototype line 419). This background was missing,
        // which left white text and a white ring on the off-white page.
        style={{ flex: 1, borderRadius: 20, backgroundColor: SOS_PANEL_BG, padding: 24, justifyContent: "space-between", alignItems: "center", gap: 24 }}
      >
        {focused ? (
          <View
            testID="sos-focus-ring"
            pointerEvents="none"
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 20, borderWidth: 4, borderColor: SOS_FOCUS_OUTER }}
          >
            <View style={{ flex: 1, borderRadius: 16, borderWidth: 2, borderColor: SOS_FOCUS_INNER }} />
          </View>
        ) : null}
        <View style={{ alignItems: "center", gap: 18 }}>
          <View style={{ width: 96, height: 96, alignItems: "center", justifyContent: "center" }}>
            <Animated.View
              style={{
                position: "absolute",
                width: 96,
                height: 96,
                borderRadius: 999,
                backgroundColor: SOS_TEXT,
                opacity,
                transform: [{ scale }],
              }}
            />
            <View style={{ width: 96, height: 96, borderRadius: 999, backgroundColor: SOS_TEXT, alignItems: "center", justifyContent: "center" }}>
              <Icon name="phone" size={44} color={SOS_PANEL_BG} />
            </View>
          </View>
          <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, lineHeight: 26 * 1.2, color: SOS_TEXT, textAlign: "center" }}>{headline}</Text>
          <Text style={{ fontFamily: typography.fontFamily.body, fontSize: 17, color: SOS_TEXT, textAlign: "center" }}>{detail}</Text>
          {selectionLine ? (
            <Text testID="sos-selection" style={{ fontFamily: typography.fontFamily.body, fontSize: 15, color: SOS_TEXT, textAlign: "center" }}>
              {selectionLine}
            </Text>
          ) : null}
        </View>

        <View style={{ width: "100%", gap: 12 }}>
          <View style={{ minHeight: 92, borderRadius: 16, borderWidth: 3, borderColor: SOS_TEXT, alignItems: "center", justifyContent: "center", padding: 12 }}>
            <Text style={{ fontFamily: typography.fontFamily.body, fontSize: 19, fontWeight: typography.fontWeight.bold, color: SOS_TEXT }}>{holdLabel}</Text>
          </View>
          <Text style={{ fontFamily: typography.fontFamily.body, fontSize: 15, color: SOS_TEXT, textAlign: "center" }}>{sosCopy.cancelHint}</Text>
        </View>
      </Pressable>
    </AppShell>
  );
}
