import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Icon } from "@/components/ds/Icon.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { useReducedMotion } from "@/theme/useReducedMotion.ts";
import { services } from "@/services/container.ts";
import type { EmergencyContactRecord } from "@/services/contracts/backend.ts";
import { canHoldInteract, cancelToArmed, startCountdown, tickCountdown, type SosPhase } from "@/state/sosMachine.ts";
import { sosCopy } from "@/copy/index.ts";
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

  const [contact, setContact] = useState<EmergencyContactRecord | null | undefined>(undefined);
  const [phase, setPhase] = useState<SosPhase>({ kind: "armed" });
  const [scale] = useState(() => new Animated.Value(1));
  const [opacity] = useState(() => new Animated.Value(0.5));
  const [focused, setFocused] = useState(false);

  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const phaseRef = useRef<SosPhase>(phase);
  useEffect(() => {
    phaseRef.current = phase;
  });
  const countdownTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const chrome = useAppChrome("sos", { sosState: phase.kind });

  useEffect(() => {
    services.emergencyContact.getContact().then(setContact);
  }, []);

  function backToNavigation() {
    if (placeId) router.replace({ pathname: "/guiding", params: { placeId } });
    else router.replace("/home");
  }

  function cancelLowVisionCall() {
    // Declined: don't ask again for a while, or a dark room would loop the
    // user straight back here.
    snoozeLowVisionWarnings();
    speech.speak(sosCopy.lowVision.spokenCancelled, { priority: "emergency" });
    backToNavigation();
  }

  // Low-vision entry: speak the warning first, then start the countdown.
  useEffect(() => {
    if (!lowVision || contact === undefined) return;
    if (contact === null) {
      snoozeLowVisionWarnings();
      speech.speak(sosCopy.lowVision.spokenNoContact, { priority: "emergency" });
      backToNavigation();
      return;
    }
    let done = false;
    const begin = () => {
      if (done) return;
      done = true;
      clearTimeout(fallback);
      const from = sosCopy.lowVision.countdownStart;
      setPhase((current) => (current.kind === "armed" ? startCountdown(from) : current));
      speech.speak(sosCopy.lowVision.spokenCountdown(contact.name, from), { priority: "emergency" });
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

  useEffect(() => {
    if (phase.kind !== "calling" || !contact) return;
    speech.speak(sosCopy.spokenCalling(contact.name), { priority: "emergency" });
    void services.dialer.callNumber(contact.phoneE164);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase.kind]);

  function handlePressIn() {
    if (!contact || !canHoldInteract(phase)) return;
    holdTimer.current = setTimeout(() => {
      if (lowVision) {
        if (phaseRef.current.kind !== "calling") cancelLowVisionCall();
        return;
      }
      if (phase.kind === "armed") {
        setPhase(startCountdown());
        speech.speak(sosCopy.spokenArmCountdown(contact.name), { priority: "emergency" });
      } else if (phase.kind === "counting") {
        setPhase(cancelToArmed());
        speech.speak(sosCopy.spokenCancelled);
      }
    }, sosCopy.holdDurationMs);
  }

  function handlePressOut() {
    if (holdTimer.current) {
      clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
  }

  const contactName = contact?.name ?? "your contact";
  const headline =
    phase.kind === "calling"
      ? sosCopy.headline.calling(contactName)
      : phase.kind === "counting"
        ? sosCopy.headline.counting(contactName, phase.count)
        : lowVision
          ? sosCopy.lowVision.headline
          : sosCopy.headline.idle(contactName);
  const detail =
    phase.kind === "calling"
      ? sosCopy.detail.calling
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

  if (contact === null) {
    return (
      <AppShell {...chrome} scroll={false}>
        <View
          testID="sos-panel-empty"
          style={{ flex: 1, borderRadius: 20, backgroundColor: SOS_PANEL_BG, alignItems: "center", justifyContent: "center", gap: 16, padding: 24 }}
        >
          <Icon name="phone" size={40} color={SOS_TEXT} />
          <Text style={{ fontFamily: typography.fontFamily.body, fontSize: 17, lineHeight: 17 * 1.5, color: SOS_TEXT, textAlign: "center" }}>{sosCopy.noContactExplanation}</Text>
        </View>
      </AppShell>
    );
  }

  return (
    <AppShell {...chrome} scroll={false}>
      <Pressable
        testID="sos-target"
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        accessibilityRole="button"
        accessibilityLabel={`${headline}. ${detail}`}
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
