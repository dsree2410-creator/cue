import { colors } from "./colors.ts";
import { elevation, focusRing, radius, borderWidth, shadow } from "./elevation.ts";
import { motion } from "./motion.ts";
import { spacing } from "./spacing.ts";
import { typography } from "./typography.ts";

export * from "./colors.ts";
export * from "./typography.ts";
export * from "./spacing.ts";
export * from "./elevation.ts";
export * from "./motion.ts";
export * from "./useReducedMotion.ts";
export { fontAssets } from "./fonts.ts";

export const theme = {
  colors,
  typography,
  spacing,
  radius,
  borderWidth,
  elevation,
  shadow,
  focusRing,
  motion,
} as const;

export type Theme = typeof theme;
