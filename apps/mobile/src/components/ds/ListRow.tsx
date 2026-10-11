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
  /** Long press (with TalkBack: double-tap and hold). Also offered as a named TalkBack action when `longPressLabel` is set. */
  onLongPress?: () => void;
  /** TalkBack's actions-menu name for the long press, e.g. "Delete place". */
  longPressLabel?: string;
  testID?: string;
  accessibilityHint?: string;
}

/** Ported from components/navigation/ListRow.jsx — 76px minimum height
 * (handoff §6). */
export function ListRow({ icon, title, detail, trailing, chevron = true, tone = "default", onPress, onLongPress, longPressLabel, testID, accessibilityHint }: ListRowProps) {
  const disc = DISC[tone];

  // Only a Pressable understands a style *function*; a plain View silently
  // ignores one. A row with no onPress (the static Earphones row) renders as a
  // View, so it must get the same style as a plain object — passing it the
  // function left it with no row layout, padding, background or border (icon
  // stacked above the text). The Pressable branch below is unchanged.
  const rowStyle = (pressed: boolean) => ({
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: space[5],
    minHeight: layout.tapMin,
    paddingVertical: space[4],
    paddingHorizontal: space[5],
    backgroundColor: pressed && onPress ? colors.neutral[50] : colors.surface.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  });

  const content = (
    <>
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
    </>
  );

  if (!onPress) {
    // Static row: stays a non-interactive View — no button role, no press
    // handler, nothing for TalkBack to announce as activatable.
    return (
      <View testID={testID} accessibilityHint={accessibilityHint} style={rowStyle(false)}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail ?? ""}`}
      accessibilityHint={accessibilityHint}
      accessibilityActions={onLongPress && longPressLabel ? [{ name: "longpress", label: longPressLabel }] : undefined}
      onAccessibilityAction={onLongPress ? (e) => e.nativeEvent.actionName === "longpress" && onLongPress() : undefined}
      style={({ pressed }) => rowStyle(pressed)}
    >
      {content}
    </Pressable>
  );
}
