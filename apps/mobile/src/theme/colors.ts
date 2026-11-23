// Ported 1:1 from design/design_handoff_cue_final/_ds/.../tokens/colors.css.
// Every hex value here must match the source file exactly — do not eyeball.

export const brand = {
  navy: "#0F1F3D",
  teal: "#1A7F8F",
  amber: "#FFB703",
  amberLight: "#FFD166",
  offwhite: "#F6F8FB",
  charcoal: "#111827",
  red: "#D64545",
  green: "#2E8B70",
  white: "#FFFFFF",
} as const;

export const navyRamp = {
  900: "#080F1F",
  800: "#0B172E",
  700: "#0F1F3D",
  600: "#1B3159",
  500: "#2A4374",
  300: "#7488A8",
  100: "#D6DDE8",
  50: "#EBEFF5",
} as const;

export const tealRamp = {
  800: "#0F5B67",
  700: "#166C79",
  600: "#1A7F8F",
  400: "#4FA3AF",
  200: "#A9D2D8",
  50: "#E8F3F5",
} as const;

export const amberRamp = {
  700: "#C98C00",
  600: "#E5A200",
  500: "#FFB703",
  300: "#FFD166",
  100: "#FFF0CC",
  50: "#FFF8E8",
} as const;

export const dangerRamp = {
  700: "#A62F2F",
  500: "#D64545",
  100: "#F9DEDE",
  50: "#FDF1F1",
} as const;

export const safeRamp = {
  700: "#1F6952",
  500: "#2E8B70",
  100: "#D7EDE5",
  50: "#EFF8F4",
} as const;

export const neutral = {
  0: "#FFFFFF",
  50: "#F6F8FB",
  100: "#EEF1F6",
  200: "#DFE4EC",
  300: "#C4CBD6",
  500: "#6B7484",
  700: "#3A4250",
  900: "#111827",
} as const;

// Semantic aliases (surfaces / text / borders / interactive), one to one
// with the `--surface-*` / `--text-*` / `--border-*` / `--action-*` custom
// properties in colors.css.
export const surface = {
  page: brand.offwhite,
  card: neutral[0],
  sunken: neutral[100],
  inverse: brand.navy,
  inverseRaised: navyRamp[600],
  brand: brand.navy,
  brandSoft: navyRamp[50],
  accent: brand.amber,
  accentSoft: amberRamp[50],
  info: tealRamp[50],
  danger: dangerRamp[50],
  safe: safeRamp[50],
} as const;

export const text = {
  body: brand.charcoal,
  heading: brand.navy,
  muted: neutral[500],
  onInverse: neutral[0],
  onInverseMuted: "#B9C4D6",
  link: tealRamp[800],
  linkHover: brand.navy,
  danger: dangerRamp[700],
  safe: safeRamp[700],
  warning: amberRamp[700],
} as const;

export const border = {
  subtle: neutral[200],
  strong: neutral[300],
  brand: brand.navy,
  focus: brand.amber,
  inverse: "rgba(255,255,255,.18)",
} as const;

export const action = {
  primaryBg: brand.navy,
  primaryBgHover: navyRamp[600],
  primaryBgActive: navyRamp[900],
  primaryFg: neutral[0],
  secondaryBg: brand.teal,
  secondaryBgHover: tealRamp[700],
  secondaryBgActive: tealRamp[800],
  secondaryFg: neutral[0],
  accentBg: brand.amber,
  accentBgHover: amberRamp[600],
  accentFg: brand.navy,
  // "Detect obstacles" on Home (2026-11-23): Cue's own green (safeRamp 700,
  // the darker shade of brand.green) — not blue, red or yellow, as asked,
  // and in the app's palette. White on it is about 6.6:1, readable with
  // partial sight. (The first try, a neon #00E676, didn't match the palette.)
  greenBg: safeRamp[700],
  greenBgHover: "#174F3E",
  greenFg: neutral[0],
  ghostFg: brand.navy,
  ghostBgHover: navyRamp[50],
  disabledBg: neutral[200],
  disabledFg: neutral[500],
} as const;

// Status-tone lookups used by StatusAlert, Badge, ListRow icon discs and the
// alert-log dot (green safe / red danger / amber warning) — see
// src/speech/formatAlert.ts for the tone → color mapping used there.
export const statusTone = {
  safe: { bg: safeRamp[50], fg: safeRamp[700], solid: safe500(), ring: safeRamp[100] },
  danger: { bg: dangerRamp[50], fg: dangerRamp[700], solid: dangerRamp[500], ring: dangerRamp[100] },
  warning: { bg: amberRamp[50], fg: amberRamp[700], solid: amberRamp[500], ring: amberRamp[100] },
  info: { bg: tealRamp[50], fg: tealRamp[800], solid: tealRamp[600], ring: tealRamp[200] },
} as const;

function safe500(): string {
  return safeRamp[500];
}

export const gradients = {
  brand: ["#0F1F3D", "#1A7F8F"],
  accent: ["#FFB703", "#FFD166"],
} as const;

export const colors = {
  brand,
  navyRamp,
  tealRamp,
  amberRamp,
  dangerRamp,
  safeRamp,
  neutral,
  surface,
  text,
  border,
  action,
  statusTone,
  gradients,
} as const;
