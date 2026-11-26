import type { BadgeTone } from "@/components/ds/Badge";
import type { ReleaseDisplayStatus } from "@/lib/api";

/** display_status -> Badge tone + label. The design's own STATUS_TONE map
 * (Cue Admin Portal.dc.html) never shows a "draft" row — its RELEASES
 * sample only ever has already-published builds — so "teal" for draft is
 * this phase's own choice, not a ported value (see Phase 3 report's
 * "Design Gaps and Adaptations"). The other three match the design's
 * colors as closely as the design-system Badge's fixed tone set allows:
 * Live -> safe (green), Superseded -> neutral (its background is
 * `--neutral-100`, near-identical to the design's `#EBEFF5`), Archived ->
 * warning (amber, the closest existing tone to the design's own amber-ish
 * archived color). */
export const RELEASE_STATUS_TONE: Record<ReleaseDisplayStatus, BadgeTone> = {
  draft: "teal",
  live: "safe",
  superseded: "neutral",
  archived: "warning",
};

export const RELEASE_STATUS_LABEL: Record<ReleaseDisplayStatus, string> = {
  draft: "Draft",
  live: "Live",
  superseded: "Superseded",
  archived: "Archived",
};
