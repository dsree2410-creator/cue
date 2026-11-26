import { Pressable, Text, View } from "react-native";
import { Icon } from "./Icon.tsx";
import { colors } from "@/theme/colors.ts";
import { typography } from "@/theme/typography.ts";
import { space, layout } from "@/theme/spacing.ts";
import { radius } from "@/theme/elevation.ts";

export interface CheckboxProps {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  testID?: string;
}

/** Ported from components/forms/Checkbox.jsx. */
export function Checkbox({ checked, onChange, label, description, disabled, testID }: CheckboxProps) {
  return (
    <Pressable
      testID={testID}
      onPress={() => !disabled && onChange(!checked)}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled: !!disabled }}
      accessibilityLabel={label}
      accessibilityHint={description}
      style={{
        flexDirection: "row",
        alignItems: "flex-start",
        gap: space[4],
        minHeight: layout.tapMinCompact,
        paddingVertical: space[2],
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <View
        style={{
          width: 28,
          height: 28,
          marginTop: 2,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: radius.sm,
          backgroundColor: checked ? colors.brand.navy : colors.surface.card,
          borderWidth: 2,
          borderColor: checked ? colors.brand.navy : colors.border.strong,
        }}
      >
        {checked ? <Icon name="check" size={18} color="#fff" /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, color: colors.text.body }}>{label}</Text>
        {description ? (
          <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.sm, color: colors.text.muted }}>
            {description}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
