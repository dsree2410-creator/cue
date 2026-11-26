// "Can the camera see?" — judged from the pixels of each frame, before
// anyone relies on what the detector says about them.
//
// In the dark, or with a hand, a pocket or a wall against the lens, the
// detector goes quiet. Silence there is dangerous: it sounds like "nothing in
// the way" (P5). So a run of unusable frames is treated as a problem to tell
// the user about, not as an empty scene.
//
// Pure: no React, no native modules, unit-tested off-device.

export type Visibility =
  | "ok"
  /** Very little light. */
  | "dark"
  /** Dim: objects are unlikely to be clear. */
  | "dim"
  /** Almost no detail anywhere: lens covered, or a surface right up against it. */
  | "blocked";

/** Starting values (P9). 0–255 luma; tune on the phone in real rooms.
 * 2026-11-23: "low light" was said in well-lit rooms (glasses camera). USB
 * cameras expose darker than the phone's, and a plain wall or floor has
 * little detail. Now only "dark" and "blocked" count as the camera being
 * unable to see; "dim" is shown for diagnostics only (the detector still
 * works there), and "blocked" needs an almost perfectly flat picture. */
export const VISIBILITY_THRESHOLDS = {
  /** Average brightness at or below this is "dark". */
  dark: 20,
  /** Average brightness at or below this is "dim" (diagnostic only: never a warning). */
  dim: 55,
  /** Brightness spread (standard deviation) at or below this means a flat, detail-free frame. */
  flat: 5,
  /** Look at about this many pixels per frame, not all of them. */
  sampleCount: 2500,
} as const;

export interface VisibilityReading {
  visibility: Visibility;
  /** Average brightness, 0–255, for diagnostics. */
  meanLuma: number;
  /** Brightness spread (standard deviation), for diagnostics. */
  spread: number;
}

/** `data` is RGBA, row by row, as the decoder returns it. */
export function assessVisibility(data: Uint8Array, width: number, height: number): VisibilityReading {
  const pixels = Math.max(0, Math.min(width * height, Math.floor(data.length / 4)));
  if (pixels === 0) return { visibility: "blocked", meanLuma: 0, spread: 0 };

  const stride = Math.max(1, Math.floor(pixels / VISIBILITY_THRESHOLDS.sampleCount));
  let n = 0;
  let sum = 0;
  let sumSq = 0;
  for (let p = 0; p < pixels; p += stride) {
    const i = p * 4;
    const luma = 0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!;
    sum += luma;
    sumSq += luma * luma;
    n += 1;
  }
  const meanLuma = sum / n;
  const spread = Math.sqrt(Math.max(0, sumSq / n - meanLuma * meanLuma));

  let visibility: Visibility = "ok";
  if (meanLuma <= VISIBILITY_THRESHOLDS.dark) visibility = "dark";
  else if (spread <= VISIBILITY_THRESHOLDS.flat) visibility = "blocked";
  else if (meanLuma <= VISIBILITY_THRESHOLDS.dim) visibility = "dim";
  return { visibility, meanLuma, spread };
}

/** After the user declines the emergency call, don't ask again straight away. */
export const LOW_VISION_SNOOZE_MS = 2 * 60_000;

// Module-level on purpose: Guiding unmounts to show the SOS screen and
// mounts afresh when the user cancels, so the snooze has to outlive it.
let snoozedUntil = 0;

export function snoozeLowVisionWarnings(now: number = Date.now(), ms: number = LOW_VISION_SNOOZE_MS): void {
  snoozedUntil = now + ms;
}

export function lowVisionSnoozed(now: number = Date.now()): boolean {
  return now < snoozedUntil;
}

export function resetLowVisionSnooze(): void {
  snoozedUntil = 0;
}

/** Can the detector be trusted with this frame? Dim is fine; dark or blocked is not. */
export function isUnusable(visibility: Visibility): boolean {
  return visibility === "dark" || visibility === "blocked";
}

/**
 * Turns a stream of per-frame readings into one decision: has the camera
 * been unable to see for long enough that the user must be told? At about
 * a frame a second, 4 frames in a row is a few seconds, which rides out a
 * blink, a turn of the head or a passing shadow.
 */
export class VisibilityMonitor {
  private lowInARow = 0;
  private warned = false;

  constructor(private readonly confirmFrames: number = 4) {}

  /** True while the last two frames were unusable (for the on-screen note; one bad frame is not shown). */
  get low(): boolean {
    return this.lowInARow >= 2;
  }

  /** "warn" exactly once, when the camera has been unable to see for long enough. */
  push(visibility: Visibility, now: number): "warn" | null {
    if (!isUnusable(visibility)) {
      this.lowInARow = 0;
      this.warned = false;
      return null;
    }
    this.lowInARow += 1;
    if (this.warned || this.lowInARow < this.confirmFrames || lowVisionSnoozed(now)) return null;
    this.warned = true;
    return "warn";
  }

  reset(): void {
    this.lowInARow = 0;
    this.warned = false;
  }
}
