import { useEffect, useState } from "react";
import { Animated, Text, View } from "react-native";
import { Icon } from "./Icon.tsx";
import { colors } from "@/theme/colors.ts";
import { typography } from "@/theme/typography.ts";
import { radius, elevation } from "@/theme/elevation.ts";
import { space } from "@/theme/spacing.ts";
import { duration } from "@/theme/motion.ts";
import { useReducedMotion } from "@/theme/useReducedMotion.ts";

export type VoiceState = "listening" | "speaking" | "muted" | "arrived";

const DEFAULT_TITLE: Record<VoiceState, string> = {
  listening: "Listening…",
  speaking: "Guiding…",
  muted: "Voice off",
  arrived: "Arrived",
};

export interface VoiceStatusProps {
  state: VoiceState;
  title?: string;
  detail?: string;
}

/** Ported from components/feedback/VoiceStatus.jsx, including the 1600ms
 * expanding ring — stopped entirely when the OS "Remove animations" setting
 * is on (handoff §10), via useReducedMotion. */
export function VoiceStatus({ state, title, detail }: VoiceStatusProps) {
  const active = state === "listening" || state === "speaking";
  const reducedMotion = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(0.9));
  const [opacity] = useState(() => new Animated.Value(0.9));

  useEffect(() => {
    if (!active || reducedMotion) {
      scale.setValue(1);
      opacity.setValue(0);
      return;
    }
    scale.setValue(0.9);
    opacity.setValue(0.9);
    const loop = Animated.loop(
      Animated.parallel([
        Animated.timing(scale, { toValue: 1.25, duration: duration.pulse, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0, duration: duration.pulse, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, reducedMotion, scale, opacity]);

  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={`${title || DEFAULT_TITLE[state]}. ${detail ?? ""}`}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: space[5],
        backgroundColor: active ? colors.brand.teal : colors.navyRamp[600],
        borderRadius: radius.card,
        padding: space[5],
        elevation: elevation.md,
      }}
    >
      <View style={{ width: 56, height: 56, alignItems: "center", justifyContent: "center" }}>
        {active ? (
          <Animated.View
            style={{
              position: "absolute",
              width: 56,
              height: 56,
              borderRadius: 999,
              borderWidth: 2,
              borderColor: "rgba(255,255,255,.45)",
              transform: [{ scale }],
              opacity,
            }}
          />
        ) : null}
        <View style={{ width: 56, height: 56, borderRadius: 999, backgroundColor: "rgba(255,255,255,.16)", alignItems: "center", justifyContent: "center" }}>
          <Icon name={state === "muted" ? "volume-x" : "volume-2"} size={28} color="#fff" />
        </View>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontFamily: typography.fontFamily.heading, fontWeight: typography.fontWeight.semibold, fontSize: typography.fontSize.lg, color: "#fff" }}>
          {title || DEFAULT_TITLE[state]}
        </Text>
        <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.sm, color: "rgba(255,255,255,.86)" }}>
          {detail || "We're guiding you ahead."}
        </Text>
      </View>
    </View>
  );
}
