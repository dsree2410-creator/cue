import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, Text, View } from "react-native";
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

const COUNTDOWN_TICK_MS = 1000;

export default function SosScreen() {
  const speech = useSpeechController();
  const reducedMotion = useReducedMotion();

  const [contact, setContact] = useState<EmergencyContactRecord | null | undefined>(undefined);
  const [phase, setPhase] = useState<SosPhase>({ kind: "armed" });
  const [scale] = useState(() => new Animated.Value(1));
  const [opacity] = useState(() => new Animated.Value(0.5));

  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const chrome = useAppChrome("sos", { sosState: phase.kind });

  useEffect(() => {
    services.emergencyContact.getContact().then(setContact);
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      scale.stopAnimation();
      opacity.stopAnimation();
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
    phase.kind === "calling" ? sosCopy.headline.calling(contactName) : phase.kind === "counting" ? sosCopy.headline.counting(contactName, phase.count) : sosCopy.headline.idle(contactName);
  const detail = phase.kind === "calling" ? sosCopy.detail.calling : phase.kind === "counting" ? sosCopy.detail.counting : sosCopy.detail.idle;
  const holdLabel = phase.kind === "calling" ? sosCopy.holdLabel.calling : phase.kind === "counting" ? sosCopy.holdLabel.counting : sosCopy.holdLabel.idleOrArmed;

  if (contact === null) {
    return (
      <AppShell {...chrome}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 24 }}>
          <Icon name="phone" size={40} color="#fff" />
          <Text style={{ fontFamily: typography.fontFamily.body, fontSize: 17, lineHeight: 17 * 1.5, color: "#fff", textAlign: "center" }}>{sosCopy.noContactExplanation}</Text>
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
        style={{ flex: 1, borderRadius: 20, padding: 24, justifyContent: "space-between", alignItems: "center", gap: 24 }}
      >
        <View style={{ alignItems: "center", gap: 18 }}>
          <View style={{ width: 96, height: 96, alignItems: "center", justifyContent: "center" }}>
            <Animated.View
              style={{
                position: "absolute",
                width: 96,
                height: 96,
                borderRadius: 999,
                backgroundColor: "#fff",
                opacity,
                transform: [{ scale }],
              }}
            />
            <View style={{ width: 96, height: 96, borderRadius: 999, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" }}>
              <Icon name="phone" size={44} color="#D64545" />
            </View>
          </View>
          <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, lineHeight: 26 * 1.2, color: "#fff", textAlign: "center" }}>{headline}</Text>
          <Text style={{ fontFamily: typography.fontFamily.body, fontSize: 17, color: "#FFE2E2", textAlign: "center" }}>{detail}</Text>
        </View>

        <View style={{ width: "100%", gap: 12 }}>
          <View style={{ minHeight: 92, borderRadius: 16, borderWidth: 3, borderColor: "#fff", alignItems: "center", justifyContent: "center", padding: 12 }}>
            <Text style={{ fontFamily: typography.fontFamily.body, fontSize: 19, fontWeight: typography.fontWeight.bold, color: "#fff" }}>{holdLabel}</Text>
          </View>
          <Text style={{ fontFamily: typography.fontFamily.body, fontSize: 15, color: "#FFE2E2", textAlign: "center" }}>{sosCopy.cancelHint}</Text>
        </View>
      </Pressable>
    </AppShell>
  );
}
