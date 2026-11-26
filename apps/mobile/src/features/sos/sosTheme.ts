// Colours for the Emergency (SOS) screen, kept apart from the design tokens
// in theme/colors.ts (which are ported 1:1 and must stay that way).
//
// The design's panel is #D64545 with white text (prototype line 419). That pair
// measures 4.38:1, just under the 4.5:1 AA minimum for body-size text, and the
// old #FFE2E2 secondary text measured 3.59:1. So the panel is a hair darker
// (#D24141, 4.59:1 with white) and every line of text is plain white. This is a
// deliberate deviation from the design, flagged for the product owner's
// approval in docs/decisions.md (PS3) — change SOS_PANEL_BG here to revert.
//
// The app is locked to a light theme (app.config.ts userInterfaceStyle), and
// every value below is a fixed hex, so none of it depends on the system theme.

export const SOS_PANEL_BG = "#D24141";
export const SOS_TEXT = "#FFFFFF";
/** Amber focus ring (design token border.focus) with a navy inner line, so the
 * ring stays visible against both the red panel (amber alone is 2.5:1) and the
 * off-white page around it. */
export const SOS_FOCUS_OUTER = "#FFB703";
export const SOS_FOCUS_INNER = "#0F1F3D";

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.2126 * channel(r!) + 0.7152 * channel(g!) + 0.0722 * channel(b!);
}

/** WCAG 2.x contrast ratio between two #RRGGBB colours. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}
