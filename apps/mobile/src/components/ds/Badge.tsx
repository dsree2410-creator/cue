import { Text, View } from "react-native";
import { Icon } from "./Icon.tsx";
import type { IconName } from "@/theme/icons.ts";
import { colors } from "@/theme/colors.ts";
import { typography } from "@/theme/typography.ts";
import { space } from "@/theme/spacing.ts";

export type BadgeTone = "warning" | "danger" | "safe" | "navy" | "teal" | "neutral";

const TONES: Record<BadgeTone, { bg: string; fg: string }> = {
  warning: { bg: colors.brand.amber, fg: colors.brand.navy },
  danger: { bg: colors.dangerRamp[500], fg: "#fff" },
  safe: { bg: colors.safeRamp[500], fg: "#fff" },
  navy: { bg: colors.brand.navy, fg: "#fff" },
  teal: { bg: colors.brand.teal, fg: "#fff" },
  neutral: { bg: colors.neutral[100], fg: colors.neutral[700] },
};

export interface BadgeProps {
  children: string;
  tone?: BadgeTone;
  icon?: IconName;
  size?: "sm" | "md";
}

/** Ported from components/core/Badge.jsx. Every status color here always
 * ships with the word too (handoff §10: "every colour signal is duplicated
 * in words") — Badge never carries meaning by color alone. */
export function Badge({ children, tone = "neutral", icon, size = "md" }: BadgeProps) {
  const t = TONES[tone];
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: space[2],
        backgroundColor: t.bg,
        borderRadius: 999,
        paddingVertical: size === "sm" ? 4 : 7,
        paddingHorizontal: size === "sm" ? 10 : 16,
        alignSelf: "flex-start",
      }}
    >
      {icon ? <Icon name={icon} size={size === "sm" ? 14 : 16} color={t.fg} /> : null}
      <Text
        style={{
          fontFamily: typography.fontFamily.body,
          fontWeight: typography.fontWeight.semibold,
          fontSize: size === "sm" ? typography.fontSize.xs : typography.fontSize.sm,
          color: t.fg,
        }}
      >
        {children}
      </Text>
    </View>
  );
}
