import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "@/theme/colors.ts";
import { radius, elevation } from "@/theme/elevation.ts";
import { space, padding as pad } from "@/theme/spacing.ts";

export type CardTone = "default" | "sunken" | "brand" | "teal" | "accent";
export type CardElevation = "none" | "sm" | "md" | "lg";
export type CardPadding = "none" | "sm" | "md" | "lg";

const TONES: Record<CardTone, { bg: string; border: string }> = {
  default: { bg: colors.surface.card, border: colors.border.subtle },
  sunken: { bg: colors.surface.sunken, border: "transparent" },
  brand: { bg: colors.surface.brand, border: "transparent" },
  teal: { bg: colors.brand.teal, border: "transparent" },
  accent: { bg: colors.surface.accentSoft, border: colors.amberRamp[100] },
};

const ELEVATIONS: Record<CardElevation, number> = { none: 0, sm: elevation.sm, md: elevation.md, lg: elevation.lg };
const PADDINGS: Record<CardPadding, number> = { none: 0, sm: space[4], md: pad.card, lg: pad.cardLg };

export interface CardProps {
  children: React.ReactNode;
  tone?: CardTone;
  elevation?: CardElevation;
  padding?: CardPadding;
  interactive?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
}

/** Ported from components/core/Card.jsx. */
export function Card({ children, tone = "default", elevation: elevationProp = "sm", padding = "md", interactive, onPress, style, accessibilityLabel, testID }: CardProps) {
  const t = TONES[tone];
  const content: StyleProp<ViewStyle> = [
    {
      backgroundColor: t.bg,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: radius.card,
      padding: PADDINGS[padding],
      elevation: ELEVATIONS[elevationProp],
    },
    style,
  ];

  if (interactive || onPress) {
    return (
      <Pressable
        testID={testID}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [content, pressed ? { elevation: ELEVATIONS.md, transform: [{ translateY: -1 }] } : null]}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View testID={testID} style={content} accessibilityLabel={accessibilityLabel}>
      {children}
    </View>
  );
}
