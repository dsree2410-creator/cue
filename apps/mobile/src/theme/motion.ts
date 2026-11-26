// Ported from tokens/motion.css. Durations are read through
// src/theme/useMotionDuration.ts (not defined here, to keep this file a
// pure token module) which collapses everything to ~1ms when the OS
// "Remove animations" setting is on, matching the source's
// `prefers-reduced-motion: reduce` block exactly.
import { Easing } from "react-native";

export const duration = {
  fast: 120,
  base: 200,
  slow: 320,
  pulse: 1600,
} as const;

// cubic-bezier(.2,.8,.2,1) / (.4,0,1,1) / (0,0,.2,1)
export const easing = {
  standard: Easing.bezier(0.2, 0.8, 0.2, 1),
  in: Easing.bezier(0.4, 0, 1, 1),
  out: Easing.bezier(0, 0, 0.2, 1),
} as const;

export const motion = { duration, easing } as const;
