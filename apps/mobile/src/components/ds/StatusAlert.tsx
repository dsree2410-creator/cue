import { Pressable, Text, View } from "react-native";
import { Icon } from "./Icon.tsx";
import type { IconName } from "@/theme/icons.ts";
import { colors } from "@/theme/colors.ts";
import { typography } from "@/theme/typography.ts";
import { radius, elevation } from "@/theme/elevation.ts";
import { space, layout } from "@/theme/spacing.ts";

export type StatusTone = "danger" | "warning" | "safe" | "info";

const TONES: Record<StatusTone, { icon: IconName; bg: string; titleColor: string; ring: string; border: string; iconColor: string }> = {
  danger: { icon: "triangle-alert", bg: colors.dangerRamp[500], titleColor: colors.text.danger, ring: colors.dangerRamp[100], border: colors.dangerRamp[100], iconColor: "#fff" },
  warning: { icon: "circle-alert", bg: colors.brand.amber, titleColor: colors.text.warning, ring: colors.amberRamp[100], border: colors.amberRamp[100], iconColor: colors.brand.navy },
  safe: { icon: "check", bg: colors.safeRamp[500], titleColor: colors.text.safe, ring: colors.safeRamp[100], border: colors.safeRamp[100], iconColor: "#fff" },
  info: { icon: "info", bg: colors.brand.teal, titleColor: colors.tealRamp[800], ring: colors.tealRamp[200], border: colors.tealRamp[200], iconColor: "#fff" },
};

export interface StatusAlertProps {
  tone?: StatusTone;
  title: string;
  detail?: string;
  chevron?: boolean;
  onPress?: () => void;
  testID?: string;
}

/** Ported from components/feedback/StatusAlert.jsx. Tone is always paired
 * with a Title Case word (danger/warning/safe/info map 1:1 to a spoken
 * word), never color alone (handoff §10). */
export function StatusAlert({ tone = "info", title, detail, chevron = true, onPress, testID }: StatusAlertProps) {
  const t = TONES[tone];
  const Wrapper = onPress ? Pressable : View;

  return (
    <Wrapper
      testID={testID}
      onPress={onPress}
      accessibilityRole={onPress ? "button" : tone === "danger" ? "alert" : "text"}
      accessibilityLabel={`${title}. ${detail ?? ""}`}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: space[5],
        backgroundColor: colors.surface.card,
        borderWidth: 1,
        borderColor: t.border,
        borderRadius: radius.card,
        paddingVertical: space[4],
        paddingHorizontal: space[5],
        minHeight: layout.tapMin,
        elevation: elevation.sm,
      }}
    >
      <View
        style={{
          width: 46,
          height: 46,
          borderRadius: 999,
          backgroundColor: t.bg,
          alignItems: "center",
          justifyContent: "center",
          shadowColor: t.ring,
          shadowOpacity: 1,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: 0 },
        }}
      >
        <Icon name={t.icon} size={24} color={t.iconColor} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontFamily: typography.fontFamily.body, fontWeight: typography.fontWeight.semibold, fontSize: typography.fontSize.body, color: t.titleColor }}>
          {title}
        </Text>
        {detail ? (
          <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.sm, color: colors.text.body, lineHeight: typography.fontSize.sm * 1.45 }}>
            {detail}
          </Text>
        ) : null}
      </View>
      {chevron ? <Icon name="chevron-right" size={22} color={colors.neutral[300]} /> : null}
    </Wrapper>
  );
}
