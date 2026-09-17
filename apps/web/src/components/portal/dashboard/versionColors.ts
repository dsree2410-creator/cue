/** Cycling palette for the version-distribution donut/legend — matches the
 * design's VERSIONS sample (navy, teal, amber, then a neutral for anything
 * past the top 3). Real data can have more versions in play than the
 * sample's 4, so this repeats rather than running out. */
export const VERSION_COLORS = ["var(--cue-navy)", "var(--cue-teal)", "var(--cue-amber)", "var(--neutral-300)"] as const;

export function colorForVersionIndex(index: number): string {
  return VERSION_COLORS[index % VERSION_COLORS.length];
}
