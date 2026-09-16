import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { Icon } from "./Icon.tsx";
import type { IconName } from "@/theme/icons.ts";
import { colors } from "@/theme/colors.ts";
import { typography } from "@/theme/typography.ts";
import { space, layout } from "@/theme/spacing.ts";

export type ListRowTone = "default" | "teal" | "amber";

const DISC: Record<ListRowTone, { bg: string; fg: string }> = {
  default: { bg: colors.navyRamp[50], fg: colors.brand.navy },
  teal: { bg: colors.tealRamp[50], fg: colors.brand.teal },
  amber: { bg: colors.amberRamp[50], fg: colors.text.warning },
};

export interface ListRowProps {
  icon?: IconName;
  title: string;
  detail?: string;
  trailing?: ReactNode;
  chevron?: boolean;
  tone?: ListRowTone;
  onPress?: () => void;
  testID?: string;
  accessibilityHint?: string;
}

/** Ported from components/navigation/ListRow.jsx — 76px minimum height
 * (handoff §6). */
export function ListRow({ icon, title, detail, trailing, chevron = true, tone = "default", onPress, testID, accessibilityHint }: ListRowProps) {
  const disc = DISC[tone];
  const Wrapper = onPress ? Pressable : View;

  return (
    <Wrapper
      testID={testID}
      onPress={onPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={onPress ? `${title}. ${detail ?? ""}` : undefined}
      accessibilityHint={accessibilityHint}
      style={({ pressed }: { pressed?: boolean } = {}) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: space[5],
        minHeight: layout.tapMin,
        paddingVertical: space[4],
        paddingHorizontal: space[5],
        backgroundColor: pressed && onPress ? colors.neutral[50] : colors.surface.card,
        borderBottomWidth: 1,
        borderBottomColor: colors.border.subtle,
      })}
    >
      {icon ? (
        <View style={{ width: 42, height: 42, borderRadius: 999, backgroundColor: disc.bg, alignItems: "center", justifyContent: "center" }}>
          <Icon name={icon} size={22} color={disc.fg} />
        </View>
      ) : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontFamily: typography.fontFamily.body, fontWeight: typography.fontWeight.semibold, fontSize: typography.fontSize.body, color: colors.text.heading }}>
          {title}
        </Text>
        {detail ? (
          <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.sm, color: colors.text.muted }}>{detail}</Text>
        ) : null}
      </View>
      {trailing}
      {chevron ? <Icon name="chevron-right" size={22} color={colors.neutral[300]} /> : null}
    </Wrapper>
  );
}
