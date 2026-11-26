// Ported from tokens/typography.css. React Native has no `rem`/`em`; the
// source's 1rem = 16px baseline is applied here to get concrete px/dp
// values, and letter-spacing (RN: absolute points, not em) is computed per
// role at its own font size via emToPx.

export const fontFamily = {
  heading: "Bitter", // --font-primary / --font-heading
  display: "CaacupeOne", // --font-display (tagline only, per the handoff)
  body: "AlbertSans", // --font-ui / --font-body / --font-label
} as const;

export const fontWeight = {
  regular: "400",
  medium: "500",
  semibold: "600",
  bold: "700",
  extrabold: "800",
} as const;

// --fs-* (rem → px at a 16px root)
export const fontSize = {
  displayXl: 56,
  display: 44,
  h1: 34,
  h2: 28,
  h3: 22,
  lg: 19,
  body: 17,
  sm: 15,
  xs: 13,
} as const;

// --lh-* (unitless multipliers in the source; RN lineHeight is absolute, so
// callers multiply by their fontSize — the composed roles below do this.)
export const lineHeightMultiplier = {
  tight: 1.15,
  snug: 1.3,
  normal: 1.55,
  loose: 1.7,
} as const;

function emToPx(em: number, fontSizePx: number): number {
  return Math.round(em * fontSizePx * 100) / 100;
}

export const letterSpacing = {
  display: (size: number) => emToPx(-0.02, size),
  heading: (size: number) => emToPx(-0.01, size),
  body: 0,
  overline: (size: number) => emToPx(0.08, size),
} as const;

export interface TextRole {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  fontWeight: (typeof fontWeight)[keyof typeof fontWeight];
  letterSpacing: number;
}

function role(
  family: string,
  size: number,
  lhMultiplier: number,
  weight: (typeof fontWeight)[keyof typeof fontWeight],
  spacing: number,
): TextRole {
  return {
    fontFamily: family,
    fontSize: size,
    lineHeight: Math.round(size * lhMultiplier),
    fontWeight: weight,
    letterSpacing: spacing,
  };
}

// --type-* composed roles.
export const type = {
  display: role(fontFamily.display, fontSize.display, lineHeightMultiplier.tight, fontWeight.regular, letterSpacing.display(fontSize.display)),
  h1: role(fontFamily.heading, fontSize.h1, lineHeightMultiplier.tight, fontWeight.bold, letterSpacing.heading(fontSize.h1)),
  h2: role(fontFamily.heading, fontSize.h2, lineHeightMultiplier.snug, fontWeight.bold, letterSpacing.heading(fontSize.h2)),
  h3: role(fontFamily.heading, fontSize.h3, lineHeightMultiplier.snug, fontWeight.semibold, letterSpacing.heading(fontSize.h3)),
  body: role(fontFamily.body, fontSize.body, lineHeightMultiplier.normal, fontWeight.regular, letterSpacing.body),
  bodyStrong: role(fontFamily.body, fontSize.body, lineHeightMultiplier.normal, fontWeight.semibold, letterSpacing.body),
  label: role(fontFamily.body, fontSize.sm, 1.2, fontWeight.semibold, letterSpacing.body),
  overline: role(fontFamily.body, fontSize.xs, 1.2, fontWeight.bold, letterSpacing.overline(fontSize.xs)),
} as const;

export const typography = {
  fontFamily,
  fontWeight,
  fontSize,
  lineHeightMultiplier,
  letterSpacing,
  type,
} as const;
