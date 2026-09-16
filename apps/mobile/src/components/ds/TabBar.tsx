import { Pressable, Text, View } from "react-native";
import { Icon } from "./Icon.tsx";
import type { IconName } from "@/theme/icons.ts";
import { colors } from "@/theme/colors.ts";
import { typography } from "@/theme/typography.ts";
import { layout } from "@/theme/spacing.ts";

export interface TabBarItem {
  id: string;
  label: string;
  icon: IconName;
}

export interface TabBarProps {
  items: readonly TabBarItem[];
  value: string;
  onChange: (id: string) => void;
}

/** Ported from components/navigation/TabBar.jsx — 76px total height. */
export function TabBar({ items, value, onChange }: TabBarProps) {
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: "row",
        height: 76,
        backgroundColor: colors.surface.card,
        borderTopWidth: 1,
        borderTopColor: colors.border.subtle,
        paddingTop: 4,
        paddingBottom: 8,
      }}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <Pressable
            key={item.id}
            onPress={() => onChange(item.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={item.label}
            style={{ flex: 1, minHeight: layout.tapMin, alignItems: "center", justifyContent: "center", gap: 4 }}
          >
            <Icon name={item.icon} size={24} color={active ? colors.brand.navy : colors.neutral[500]} />
            <Text
              style={{
                fontFamily: typography.fontFamily.body,
                fontWeight: typography.fontWeight.semibold,
                fontSize: typography.fontSize.xs,
                color: active ? colors.brand.navy : colors.neutral[500],
              }}
            >
              {item.label}
            </Text>
            <View style={{ width: 22, height: 3, borderRadius: 999, backgroundColor: active ? colors.brand.amber : "transparent" }} />
          </Pressable>
        );
      })}
    </View>
  );
}
