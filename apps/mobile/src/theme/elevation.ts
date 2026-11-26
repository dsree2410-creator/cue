// Ported from tokens/elevation.css. Android's native `elevation` always
// renders a neutral (grey/black) system shadow — there is no way to tint it
// navy without a custom shadow-drawing dependency, which is outside the
// approved library list (Section 3). This is therefore a known, accepted
// fidelity gap versus the CSS box-shadows in the source, not an oversight;
// `elevation` values below are chosen to match the source shadows' *depth*
// (xs/sm/md/lg), not their color.

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  pill: 999,
  card: 16, // --radius-card
  control: 999, // --radius-control
  field: 12, // --radius-field
} as const;

export const borderWidth = {
  hairline: 1,
  strong: 2,
} as const;

// Android elevation levels approximating --shadow-xs/sm/md/lg's visual
// weight. Use with a `backgroundColor` on the same view (Android elevation
// shadows render incorrectly on transparent backgrounds).
export const elevation = {
  xs: 1,
  sm: 3,
  md: 6,
  lg: 12,
} as const;

// Kept for any future cross-platform (iOS/web) rendering of the same
// surfaces — matches the shadow tokens' navy tint and blur radii exactly.
export const shadow = {
  xs: { shadowColor: "#0F1F3D", shadowOpacity: 0.06, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } },
  sm: { shadowColor: "#0F1F3D", shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  md: { shadowColor: "#0F1F3D", shadowOpacity: 0.1, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } },
  lg: { shadowColor: "#0F1F3D", shadowOpacity: 0.14, shadowRadius: 32, shadowOffset: { width: 0, height: 14 } },
} as const;

// The 3px amber focus ring used on every interactive element (handoff §10),
// implemented as a border since RN has no `outline`.
export const focusRing = {
  width: 3,
  color: "#FFB703",
  offset: 2,
} as const;
