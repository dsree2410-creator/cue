import { useState } from "react";
import { Text, TextInput, View, type TextInputProps } from "react-native";
import { Icon } from "./Icon.tsx";
import type { IconName } from "@/theme/icons.ts";
import { colors } from "@/theme/colors.ts";
import { typography } from "@/theme/typography.ts";
import { radius } from "@/theme/elevation.ts";
import { space, layout } from "@/theme/spacing.ts";

export interface InputProps extends Omit<TextInputProps, "style"> {
  label: string;
  hint?: string;
  error?: string;
  icon?: IconName;
  testID?: string;
}

/** Ported from components/forms/Input.jsx: 2px border, teal on focus plus a
 * 3px amber ring (handoff §6/§10 — the same amber used for the focus
 * indicator everywhere else in the app). */
export function Input({ label, hint, error, icon, testID, ...rest }: InputProps) {
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.dangerRamp[500] : focused ? colors.brand.teal : colors.border.strong;

  return (
    <View style={{ gap: space[3] }}>
      <Text
        style={{
          fontFamily: typography.fontFamily.body,
          fontWeight: typography.fontWeight.semibold,
          fontSize: typography.fontSize.sm,
          color: colors.text.heading,
        }}
      >
        {label}
      </Text>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: space[3],
          minHeight: layout.tapMin,
          paddingHorizontal: space[5],
          backgroundColor: colors.surface.card,
          borderWidth: 2,
          borderColor: focused ? colors.brand.teal : borderColor,
          borderRadius: radius.field,
          // These four keys must always be present (never spread in/out
          // conditionally) — a style key appearing or disappearing between
          // renders on the View that wraps a focused TextInput is a known
          // React Native New Architecture (Fabric) bug on Android: it can
          // cause the TextInput to immediately blur and hand focus to the
          // next focusable field, right as the keyboard opens. Toggling
          // shadowOpacity's *value* instead keeps the style object's shape
          // identical across the focus/unfocus transition.
          shadowColor: colors.brand.amber,
          shadowOpacity: focused ? 1 : 0,
          shadowRadius: 0,
          elevation: 0,
        }}
      >
        {icon ? <Icon name={icon} size={20} color={colors.neutral[500]} /> : null}
        <TextInput
          testID={testID}
          accessibilityLabel={label}
          accessibilityHint={hint}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          placeholderTextColor={colors.neutral[500]}
          style={{
            flex: 1,
            fontFamily: typography.fontFamily.body,
            fontSize: typography.fontSize.body,
            color: colors.text.body,
            paddingVertical: 14,
          }}
          {...rest}
        />
      </View>
      {hint || error ? (
        <Text
          accessibilityLiveRegion={error ? "polite" : "none"}
          style={{
            fontFamily: typography.fontFamily.body,
            fontSize: typography.fontSize.sm,
            color: error ? colors.text.danger : colors.text.muted,
          }}
        >
          {error || hint}
        </Text>
      ) : null}
    </View>
  );
}
