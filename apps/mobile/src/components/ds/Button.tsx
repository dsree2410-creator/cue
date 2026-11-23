import { useState } from "react";
import { Pressable, Text, View, type StyleProp, type ViewStyle, type TextStyle } from "react-native";
import { Icon } from "./Icon.tsx";
import type { IconName } from "@/theme/icons.ts";
import { colors } from "@/theme/colors.ts";
import { typography } from "@/theme/typography.ts";
import { radius } from "@/theme/elevation.ts";
import { space } from "@/theme/spacing.ts";

export type ButtonTone = "primary" | "secondary" | "accent" | "danger" | "bright" | "outline" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

const TONES: Record<ButtonTone, { bg: string; fg: string; border: string; pressedBg: string }> = {
  primary: { bg: colors.action.primaryBg, fg: colors.action.primaryFg, border: "transparent", pressedBg: colors.action.primaryBgHover },
  secondary: { bg: colors.action.secondaryBg, fg: colors.action.secondaryFg, border: "transparent", pressedBg: colors.action.secondaryBgHover },
  accent: { bg: colors.action.accentBg, fg: colors.action.accentFg, border: "transparent", pressedBg: colors.action.accentBgHover },
  danger: { bg: colors.dangerRamp[500], fg: "#fff", border: "transparent", pressedBg: colors.dangerRamp[700] },
  bright: { bg: colors.action.brightBg, fg: colors.action.brightFg, border: "transparent", pressedBg: colors.action.brightBgHover },
  outline: { bg: "transparent", fg: colors.action.ghostFg, border: colors.border.brand, pressedBg: colors.action.ghostBgHover },
  ghost: { bg: "transparent", fg: colors.action.ghostFg, border: "transparent", pressedBg: colors.action.ghostBgHover },
};

const SIZES: Record<ButtonSize, { height: number; paddingX: number; fontSize: number; icon: number }> = {
  sm: { height: 44, paddingX: 18, fontSize: typography.fontSize.sm, icon: 18 },
  md: { height: 52, paddingX: 24, fontSize: typography.fontSize.body, icon: 20 },
  lg: { height: 60, paddingX: 32, fontSize: typography.fontSize.lg, icon: 24 },
};

export interface ButtonProps {
  children: string;
  tone?: ButtonTone;
  size?: ButtonSize;
  icon?: IconName;
  iconAfter?: IconName;
  fullWidth?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  /** Overrides colors while pressed — only the welcome screen's outline/
   * ghost buttons need this (handoff §8 item 10: they must read navy-on-
   * white, not white-on-pale, when pressed). */
  pressedStyleOverride?: { bg: string; fg: string; border?: string };
  /** Overrides the resting (unpressed) text/icon color regardless of tone —
   * paired with pressedStyleOverride for the same welcome-screen buttons,
   * which must read white-on-navy at rest (outline/ghost's default tone
   * colors are navy-on-transparent, meant for a light background). */
  foregroundOverride?: string;
  testID?: string;
  accessibilityHint?: string;
  /** What a screen reader says instead of the visible text, when the text alone
   * is ambiguous (e.g. one "Move up" button per row). */
  accessibilityLabel?: string;
}

/** Ported from components/core/Button.jsx. Web `:hover` has no mobile
 * equivalent, so hover+active collapse into RN's single "pressed" state,
 * using the source's hover color plus its active scale(.985) transform
 * (Section 6: "map hover states to pressed states"). */
export function Button({
  children,
  tone = "primary",
  size = "md",
  icon,
  iconAfter,
  fullWidth,
  disabled,
  onPress,
  style,
  pressedStyleOverride,
  foregroundOverride,
  testID,
  accessibilityHint,
  accessibilityLabel,
}: ButtonProps) {
  const t = TONES[tone];
  const s = SIZES[size];

  return (
    <Pressable
      testID={testID}
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      accessibilityHint={accessibilityHint}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }): StyleProp<ViewStyle> => {
        const bg = disabled
          ? colors.action.disabledBg
          : pressed
            ? (pressedStyleOverride?.bg ?? t.pressedBg)
            : t.bg;
        const borderColor = disabled ? "transparent" : (pressed && pressedStyleOverride?.border) || t.border;
        return [
          {
            minHeight: s.height,
            paddingHorizontal: s.paddingX,
            width: fullWidth ? "100%" : undefined,
            backgroundColor: bg,
            borderWidth: 2,
            borderColor,
            borderRadius: radius.control,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: space[3],
            // `transform: undefined` (rather than an empty array or the key
            // being absent) crashes React Native's New Architecture style
            // diffing ("Cannot read property 'forEach' of null" inside
            // processTransform's _validateTransforms) — confirmed against a
            // real device on RN 0.86.3. An identity transform is always
            // safe to pass instead.
            transform: pressed && !disabled ? [{ scale: 0.985 }] : [],
          },
          style,
        ];
      }}
    >
      {({ pressed }) => {
        const fg = disabled ? colors.action.disabledFg : pressed && pressedStyleOverride ? pressedStyleOverride.fg : (foregroundOverride ?? t.fg);
        const textStyle: TextStyle = {
          fontFamily: typography.fontFamily.body,
          fontWeight: typography.fontWeight.semibold,
          fontSize: s.fontSize,
          letterSpacing: 0.01 * s.fontSize,
          color: fg,
        };
        return (
          <View style={{ flexDirection: "row", alignItems: "center", gap: space[3] }}>
            {icon ? <Icon name={icon} size={s.icon} color={fg} /> : null}
            <Text style={textStyle}>{children}</Text>
            {iconAfter ? <Icon name={iconAfter} size={s.icon} color={fg} /> : null}
          </View>
        );
      }}
    </Pressable>
  );
}
