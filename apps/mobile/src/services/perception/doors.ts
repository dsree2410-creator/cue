// Door check (2026-11-23). The obstacle detector (RF-DETR Nano, 80 COCO
// classes) has no "door". Until a custom-trained detector exists, CLIP — a
// model that scores how well a picture matches a description — is asked
// whether the view looks like "a door" rather than a wall, cupboard, window,
// room, corridor, street, furniture, floor or person.
//
// What it can and can't do: it says a door is ahead, left or right when the
// door is a large part of the view. It gives no distance, and a door seen
// small at the end of a corridor is usually missed. Cupboards are the most
// likely confusion, which is why "cupboard" is one of the alternatives.
//
// Pure: no React, no native modules. The text side is pre-computed
// (doorPrompts.json, scripts/clip-door-prompts), so the phone only needs
// CLIP's image model.
import type { Direction } from "@/speech/formatAlert.ts";
import prompts from "./doorPrompts.json";

/** CLIP's own colour normalisation (mean/std per channel), as pixel*alpha + beta on 0–255 values.
 * The library's default for this model skips it, which made the phone's output differ from CLIP's. */
const MEAN = [0.48145466, 0.4578275, 0.40821073];
const STD = [0.26862954, 0.26130258, 0.27577711];
export const CLIP_NORMALIZE = {
  alpha: STD.map((s) => 1 / (255 * s)),
  beta: MEAN.map((m, i) => -m / STD[i]!),
};

export const DOOR_THRESHOLDS = {
  /** Door's share of the scores (0–1) for a view to count as "door". Tested: clear doors 0.4–0.97, rooms and streets under 0.05. */
  door: 0.4,
  /** Below this for the whole view, no door is likely anywhere: skip the three slices (one CLIP run instead of four).
   * Tested: rooms 0.00–0.03; a door small at the end of a corridor 0.13. */
  hint: 0.08,
  /** This sure: say it from the first check, without waiting for a second. */
  sure: 0.6,
  /** Check every Nth detection frame. It runs alongside detection, not in its way. */
  everyFrames: 2,
} as const;

type ClassKey = keyof typeof prompts.classes;
const KEYS = Object.keys(prompts.classes) as ClassKey[];
const VECTORS = KEYS.map((k) => prompts.classes[k]);
const LOGIT_SCALE = prompts.logit_scale;

/** How much the view looks like a door rather than the alternatives (softmax share, 0–1). */
export function doorScore(embedding: ArrayLike<number>): number {
  let norm = 0;
  for (let i = 0; i < embedding.length; i++) norm += embedding[i]! * embedding[i]!;
  norm = Math.sqrt(norm) || 1;
  const logits = VECTORS.map((v) => {
    let dot = 0;
    for (let i = 0; i < v.length; i++) dot += v[i]! * (embedding[i] ?? 0);
    return (LOGIT_SCALE * dot) / norm;
  });
  const max = Math.max(...logits);
  const exps = logits.map((l) => Math.exp(l - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps[KEYS.indexOf("door")]! / sum;
}

export interface RgbaImage {
  data: Uint8Array;
  width: number;
  height: number;
  format: "rgba";
  layout: "hwc";
}

/** A vertical slice of the frame, from `from` to `to` (fractions of the width). */
export function cropColumns(image: RgbaImage, from: number, to: number): RgbaImage {
  const x0 = Math.max(0, Math.floor(image.width * from));
  const x1 = Math.min(image.width, Math.ceil(image.width * to));
  const w = Math.max(1, x1 - x0);
  const out = new Uint8Array(w * image.height * 4);
  for (let y = 0; y < image.height; y++) {
    const src = (y * image.width + x0) * 4;
    out.set(image.data.subarray(src, src + w * 4), y * w * 4);
  }
  return { data: out, width: w, height: image.height, format: "rgba", layout: "hwc" };
}

/** Overlapping halves: a door on the left, in the middle, or on the right. */
const SLICES: { direction: Direction; from: number; to: number }[] = [
  { direction: "left", from: 0, to: 0.5 },
  { direction: "ahead", from: 0.25, to: 0.75 },
  { direction: "right", from: 0.5, to: 1 },
];

export interface DoorCheckResult {
  /** Where the door is, or null for no door. */
  direction: Direction | null;
  /** The best door score seen in this check (0–1), for the on-screen diagnostics. */
  score: number;
}

/**
 * One door check: the whole view and its left, middle and right halves; the
 * best of them decides. 2026-11-23: checking the halves only when the whole
 * view already looked like a door missed doors on the glasses camera, whose
 * wide (~100°) view makes a door a small part of the picture; a half-width
 * slice shows it about twice as large.
 */
export async function findDoor(image: RgbaImage, embed: (img: RgbaImage) => Promise<ArrayLike<number>>): Promise<DoorCheckResult> {
  const whole = doorScore(await embed(image));
  // No hint of a door anywhere: one run is enough (2026-11-23, speed).
  if (whole < DOOR_THRESHOLDS.hint) return { direction: null, score: whole };
  let best: { direction: Direction; score: number } = { direction: "ahead", score: whole };
  for (const s of SLICES) {
    const score = doorScore(await embed(cropColumns(image, s.from, s.to)));
    if (score > best.score) best = { direction: s.direction, score };
  }
  return { direction: best.score >= DOOR_THRESHOLDS.door ? best.direction : null, score: best.score };
}

/**
 * When a door check becomes a spoken alert: the door in 2 of the last 3
 * checks, or in one check that is sure of it (DOOR_THRESHOLDS.sure); not
 * repeated for the same side within 15 s, nor at all within 6 s.
 */
export class DoorAnnouncer {
  private history: (Direction | null)[] = [];
  private last: { direction: Direction; at: number } | null = null;

  push(direction: Direction | null, now: number, score = 0): Direction | null {
    this.history = [...this.history, direction].slice(-3);
    if (!direction) return null;
    if (this.history.filter((d) => d !== null).length < 2 && score < DOOR_THRESHOLDS.sure) return null;
    if (this.last && now - this.last.at < 6_000) return null;
    if (this.last && this.last.direction === direction && now - this.last.at < 15_000) return null;
    this.last = { direction, at: now };
    return direction;
  }

  reset(): void {
    this.history = [];
    this.last = null;
  }
}
