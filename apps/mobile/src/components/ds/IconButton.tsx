import { useState } from "react";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import { Icon } from "./Icon.tsx";
import type { IconName } from "@/theme/icons.ts";
import { colors } from "@/theme/colors.ts";

export type IconButtonTone = "plain" | "soft" | "solid" | "teal" | "inverse";
export type IconButtonSize = "sm" | "md" | "lg";

const SIZES: Record<IconButtonSize, number> = { sm: 44, md: 52, lg: 60 };
const ICON_SIZES: Record<IconButtonSize, number> = { sm: 20, md: 24, lg: 28 };

const TONES: Record<IconButtonTone, { bg: string; fg: string; pressedBg: string }> = {
  plain: { bg: "transparent", fg: colors.brand.navy, pressedBg: colors.navyRamp[50] },
  soft: { bg: colors.navyRamp[50], fg: colors.brand.navy, pressedBg: colors.navyRamp[100] },
  solid: { bg: colors.brand.navy, fg: "#fff", pressedBg: colors.navyRamp[600] },
  teal: { bg: colors.brand.teal, fg: "#fff", pressedBg: colors.tealRamp[700] },
  inverse: { bg: "rgba(255,255,255,.10)", fg: "#fff", pressedBg: "rgba(255,255,255,.20)" },
};

export interface IconButtonProps {
  icon: IconName;
  /** Always required — handoff §10: "every icon-only control has a label". */
  accessibilityLabel: string;
  tone?: IconButtonTone;
  size?: IconButtonSize;
  shape?: "circle" | "square";
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Ported from components/core/IconButton.jsx — the 44px floor from the
 * design's own accessibility rules (handoff §10). */
export function IconButton({
  icon,
  accessibilityLabel,
  tone = "plain",
  size = "md",
  shape = "circle",
  onPress,
  disabled,
  style,
  testID,
}: IconButtonProps) {
  const d = SIZES[size];
  const t = TONES[tone];
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      testID={testID}
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }): StyleProp<ViewStyle> => [
        {
          width: d,
          height: d,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: disabled ? colors.action.disabledBg : pressed ? t.pressedBg : t.bg,
          borderRadius: shape === "circle" ? 999 : 12,
          // Amber focus ring for keyboard / switch-access focus (design token
          // border.focus); amber is 9.4:1 against the navy app bar it sits on.
          ...(focused ? { borderWidth: 3, borderColor: colors.border.focus } : null),
        },
        style,
      ]}
    >
      <Icon name={icon} size={ICON_SIZES[size]} color={disabled ? colors.action.disabledFg : t.fg} />
    </Pressable>
  );
}
