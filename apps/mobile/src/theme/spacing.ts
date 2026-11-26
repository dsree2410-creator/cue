// Ported from tokens/spacing.css.

export const space = {
  0: 0,
  1: 2,
  2: 4,
  3: 8,
  4: 12,
  5: 16,
  6: 20,
  7: 24,
  8: 32,
  9: 40,
  10: 48,
  11: 64,
  12: 80,
} as const;

export const gap = {
  inline: space[3],
  stack: space[5],
  section: space[10],
} as const;

export const padding = {
  card: space[5],
  cardLg: space[7],
  screen: space[5],
  controlY: space[4],
  controlX: space[6],
} as const;

export const layout = {
  // Larger than the 44px accessibility floor, on purpose (handoff §10 / §6).
  tapMin: 56,
  tapMinCompact: 48,
  contentMax: 640,
  pageMax: 1120,
} as const;

export const spacing = { space, gap, padding, layout } as const;
