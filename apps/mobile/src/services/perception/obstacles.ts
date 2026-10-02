// Pure perception logic: no React, no native modules, so it is unit-tested
// off-device. Input is what the detector returned for one camera frame;
// output is what Cue should say, if anything.
//
// What this deliberately does NOT do (P5, docs/perception-research.md §5):
// derive "path clear" from an empty frame. A frame with no detections only
// ever means "nothing to say", never "safe to walk".
import type { DetectedAlert, Direction } from "@/speech/formatAlert.ts";
import { classInfo } from "./cocoLabels.ts";

export interface Box {
  xmin: number;
  ymin: number;
  xmax: number;
  ymax: number;
}

export interface Detection {
  label: string;
  confidence: number;
  box: Box;
}

export interface SeenObject {
  label: string; // raw model label, for diagnostics only — never spoken
  spoken: string;
  hazard: boolean;
  confidence: number;
  direction: Direction;
  /** Box area as a fraction of the frame (0–1); a rough "how big / how near" proxy. */
  areaFraction: number;
  coversCentre: boolean;
}

/** Thresholds. P9: start conservative — fewer false alarms — and tune on-device. */
export const PERCEPTION_THRESHOLDS = {
  /** Lowest confidence the detector is asked for; also the floor for "what's in front of me". */
  describe: 0.35,
  /** A live, unprompted alert needs more certainty than an answer the user asked for. */
  alert: 0.5,
} as const;

/** Horizontal thirds of the frame (§4.2). */
export function directionOf(box: Box, frameWidth: number): Direction {
  const mid = (box.xmin + box.xmax) / 2;
  if (mid < frameWidth / 3) return "left";
  if (mid > (2 * frameWidth) / 3) return "right";
  return "ahead";
}

/** Maps raw detections onto Cue's class table, dropping unknown/padding labels, highest confidence first. */
export function toSeenObjects(
  detections: Detection[],
  frameWidth: number,
  frameHeight: number,
  minConfidence: number = PERCEPTION_THRESHOLDS.describe,
): SeenObject[] {
  const frameArea = Math.max(1, frameWidth * frameHeight);
  const cx = frameWidth / 2;
  const cy = frameHeight / 2;
  const out: SeenObject[] = [];
  for (const d of detections) {
    if (!(d.confidence >= minConfidence)) continue;
    const info = classInfo(d.label);
    if (!info) continue;
    const w = Math.max(0, d.box.xmax - d.box.xmin);
    const hgt = Math.max(0, d.box.ymax - d.box.ymin);
    out.push({
      label: d.label,
      spoken: info.spoken,
      hazard: info.hazard,
      confidence: d.confidence,
      direction: directionOf(d.box, frameWidth),
      areaFraction: Math.min(1, (w * hgt) / frameArea),
      coversCentre: d.box.xmin <= cx && cx <= d.box.xmax && d.box.ymin <= cy && cy <= d.box.ymax,
    });
  }
  return out.sort((a, b) => b.confidence - a.confidence);
}

/**
 * The one hazard worth a live alert in this frame: the biggest box (nearest,
 * roughly) among hazard classes at alert confidence. Confidence breaks ties.
 */
export function pickObstacle(seen: SeenObject[], minConfidence: number = PERCEPTION_THRESHOLDS.alert): SeenObject | null {
  const candidates = seen.filter((s) => s.hazard && s.confidence >= minConfidence);
  if (!candidates.length) return null;
  return [...candidates].sort((a, b) => b.areaFraction - a.areaFraction || b.confidence - a.confidence)[0]!;
}

/**
 * "What's in front of me?": up to `max` distinct things, the one covering
 * the centre of the frame first (highest confidence among those — the spike
 * showed "smallest box" loses a fridge to the bowl in front of it), then the
 * rest by confidence.
 */
export function describeScene(seen: SeenObject[], max = 3): SeenObject[] {
  const ordered = [...seen].sort(
    (a, b) => Number(b.coversCentre) - Number(a.coversCentre) || b.confidence - a.confidence,
  );
  const names = new Set<string>();
  const out: SeenObject[] = [];
  for (const s of ordered) {
    if (names.has(s.spoken)) continue;
    names.add(s.spoken);
    out.push(s);
    if (out.length === max) break;
  }
  return out;
}

export function toObstacleAlert(obstacle: SeenObject): DetectedAlert {
  // No distanceMeters: one phone camera cannot measure it (§4.1, P7), and
  // formatAlert speaks a distance-free sentence when none is given.
  return { kind: "obstacle", label: obstacle.spoken, direction: obstacle.direction };
}

export interface AnnouncerOptions {
  /** How many recent frames to look at. */
  windowFrames?: number;
  /** How many of them must show the same object before it is spoken (filters one-frame flickers). */
  minHits?: number;
  /** Don't repeat the same object in the same direction within this long. */
  repeatAfterMs?: number;
  /** Don't re-announce the same object at all (e.g. it drifted left→ahead) within this long. */
  sameObjectGapMs?: number;
}

/**
 * Decides when a per-frame obstacle becomes a spoken alert. At roughly one
 * frame a second (RF-DETR Nano measured ~1.1 s per capture on the A35),
 * requiring 2 of the last 3 frames costs about a second of latency and
 * removes most single-frame misdetections.
 */
export class ObstacleAnnouncer {
  private readonly windowFrames: number;
  private readonly minHits: number;
  private readonly repeatAfterMs: number;
  private readonly sameObjectGapMs: number;
  private history: (string | null)[] = [];
  private last: { spoken: string; direction: Direction; at: number } | null = null;

  constructor(opts: AnnouncerOptions = {}) {
    this.windowFrames = opts.windowFrames ?? 3;
    this.minHits = opts.minHits ?? 2;
    this.repeatAfterMs = opts.repeatAfterMs ?? 10_000;
    this.sameObjectGapMs = opts.sameObjectGapMs ?? 4_000;
  }

  push(obstacle: SeenObject | null, now: number): SeenObject | null {
    this.history = [...this.history, obstacle?.spoken ?? null].slice(-this.windowFrames);
    if (!obstacle) return null;
    const hits = this.history.filter((s) => s === obstacle.spoken).length;
    if (hits < this.minHits) return null;
    const last = this.last;
    if (last && last.spoken === obstacle.spoken) {
      const since = now - last.at;
      if (since < this.sameObjectGapMs) return null;
      if (last.direction === obstacle.direction && since < this.repeatAfterMs) return null;
    }
    this.last = { spoken: obstacle.spoken, direction: obstacle.direction, at: now };
    return obstacle;
  }

  reset(): void {
    this.history = [];
    this.last = null;
  }
}
