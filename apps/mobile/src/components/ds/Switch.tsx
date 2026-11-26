import { Pressable, Switch as RNSwitch, Text, View } from "react-native";
import { colors } from "@/theme/colors.ts";
import { typography } from "@/theme/typography.ts";
import { space, layout } from "@/theme/spacing.ts";

export interface SwitchProps {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  testID?: string;
}

/** Ported from components/forms/Switch.jsx. Uses RN's native Switch (an OS
 * control) rather than redrawing the source's custom pill/thumb, so it
 * automatically gets platform-correct accessibility and switch-access
 * behavior; the label/description layout still matches the source. */
export function Switch({ checked, onChange, label, description, disabled, testID }: SwitchProps) {
  return (
    <Pressable
      onPress={() => !disabled && onChange(!checked)}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked, disabled: !!disabled }}
      accessibilityLabel={label}
      accessibilityHint={description}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: space[5],
        minHeight: layout.tapMin,
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          style={{
            fontFamily: typography.fontFamily.body,
            fontWeight: typography.fontWeight.semibold,
            fontSize: typography.fontSize.body,
            color: colors.text.heading,
          }}
        >
          {label}
        </Text>
        {description ? (
          <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.sm, color: colors.text.muted }}>
            {description}
          </Text>
        ) : null}
      </View>
      {/* Purely visual: the Pressable above is the single accessible
          control (screen readers must announce this once, not twice). */}
      <View pointerEvents="none">
        <RNSwitch
          value={checked}
          disabled={disabled}
          testID={testID}
          importantForAccessibility="no-hide-descendants"
          trackColor={{ false: colors.neutral[300], true: colors.brand.teal }}
          thumbColor="#fff"
        />
      </View>
    </Pressable>
  );
}
