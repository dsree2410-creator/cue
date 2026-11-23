// Pure perception logic: no React, no native modules, so it is unit-tested
// off-device. Input is what the detector returned for one camera frame;
// output is what Cue should say, if anything.
//
// What this deliberately does NOT do (P5, docs/perception-research.md §5):
// derive "path clear" from an empty frame. A frame with no detections only
// ever means "nothing to say", never "safe to walk".
import type { DetectedAlert, Direction, ObstacleGuidance } from "@/speech/formatAlert.ts";
import { classInfo } from "./cocoLabels.ts";
import { GEOMETRY, distanceFeet, estimateGeometry, guidanceFor } from "./geometry.ts";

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
  /** Always a walking hazard by its kind (person, chair, car…), wherever it is in the frame. */
  hazard: boolean;
  /** In the walking path and close: an everyday object here is a hazard too (see PATH_RULE). */
  inPath: boolean;
  confidence: number;
  direction: Direction;
  /** Box area as a fraction of the frame (0–1); a rough "how big / how near" proxy. */
  areaFraction: number;
  coversCentre: boolean;
  /** Estimated distance, feet (rounded down); null when the box is cut off too much to measure. */
  distanceFeet: number | null;
  /** How far, and which way to step if it is in the way; null with no distance. */
  guidance: ObstacleGuidance | null;
}

/** Thresholds. P9: start conservative — fewer false alarms — and tune on-device. */
export const PERCEPTION_THRESHOLDS = {
  /** Lowest confidence the detector is asked for; also the floor for "what's in front of me". */
  describe: 0.35,
  /** A live, unprompted alert needs more certainty than an answer the user asked for.
   * 2026-11-23: 0.5 → 0.45 after real objects were missed on the glasses camera (no false alarms reported). */
  alert: 0.45,
  /** So sure, and in the walking path: spoken from the first photo, without waiting for a second. */
  instant: 0.7,
} as const;

/**
 * When an everyday object (a bottle, a bag, a box…) counts as a hazard.
 * One phone camera cannot measure distance (P7), so "in the way" is read
 * from where the box sits in an upright frame. Starting values, to be tuned
 * on the device (P9).
 */
export const PATH_RULE = {
  /** The box must overlap the middle third of the frame: the walking corridor. */
  corridorFrom: 1 / 3,
  corridorTo: 2 / 3,
  /** Its bottom edge reaches the lowest quarter of the frame: low and close, e.g. on the floor just ahead. */
  nearBottom: 0.75,
  /** Or it fills this much of the frame: close enough to walk into, whatever its height. */
  nearArea: 0.2,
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
  /** The photo's 35 mm-equivalent focal length (EXIF), for distances. */
  focal35mm: number = GEOMETRY.defaultFocal35mm,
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
    const areaFraction = Math.min(1, (w * hgt) / frameArea);
    const inCorridor =
      d.box.xmax >= frameWidth * PATH_RULE.corridorFrom && d.box.xmin <= frameWidth * PATH_RULE.corridorTo;
    const near = d.box.ymax >= frameHeight * PATH_RULE.nearBottom || areaFraction >= PATH_RULE.nearArea;
    const geometry = estimateGeometry(d.box, frameWidth, frameHeight, info, focal35mm);
    out.push({
      label: d.label,
      spoken: info.spoken,
      hazard: info.hazard,
      inPath: inCorridor && near,
      confidence: d.confidence,
      direction: directionOf(d.box, frameWidth),
      areaFraction,
      coversCentre: d.box.xmin <= cx && cx <= d.box.xmax && d.box.ymin <= cy && cy <= d.box.ymax,
      distanceFeet: geometry.distanceM === null ? null : distanceFeet(geometry.distanceM),
      guidance: guidanceFor(geometry),
    });
  }
  return out.sort((a, b) => b.confidence - a.confidence);
}

/** Worth a spoken alert: a hazard by kind anywhere in view, or any recognised object in the walking path. */
export function isHazard(s: SeenObject): boolean {
  return s.hazard || s.inPath;
}

/**
 * Every hazard worth a live alert in this frame, biggest box (nearest,
 * roughly) first; confidence breaks ties. Everyday objects off to the side
 * or far away are never alerted on.
 */
export function pickObstacles(seen: SeenObject[], minConfidence: number = PERCEPTION_THRESHOLDS.alert): SeenObject[] {
  return seen
    .filter((s) => isHazard(s) && s.confidence >= minConfidence)
    .sort((a, b) => b.areaFraction - a.areaFraction || b.confidence - a.confidence);
}

/** The one hazard worth a live alert in this frame (the first of pickObstacles), or null. */
export function pickObstacle(seen: SeenObject[], minConfidence: number = PERCEPTION_THRESHOLDS.alert): SeenObject | null {
  return pickObstacles(seen, minConfidence)[0] ?? null;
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
  // Distances are estimates in feet (geometry.ts). With no estimate,
  // formatAlert speaks a distance-free sentence.
  const alert: DetectedAlert = { kind: "obstacle", label: obstacle.spoken, direction: obstacle.direction };
  if (obstacle.guidance) alert.guidance = obstacle.guidance;
  return alert;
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
 *
 * 2026-11-23 (objects missed on the glasses camera): every hazard in a frame
 * counts towards its own 2-of-3, not just the biggest one, so two objects in
 * view no longer keep each other from being announced; and something very
 * likely (PERCEPTION_THRESHOLDS.instant) in the walking path is spoken from
 * its first frame.
 */
export class ObstacleAnnouncer {
  private readonly windowFrames: number;
  private readonly minHits: number;
  private readonly repeatAfterMs: number;
  private readonly sameObjectGapMs: number;
  private history: Set<string>[] = [];
  private last: { spoken: string; direction: Direction; at: number } | null = null;

  constructor(opts: AnnouncerOptions = {}) {
    this.windowFrames = opts.windowFrames ?? 3;
    this.minHits = opts.minHits ?? 2;
    this.repeatAfterMs = opts.repeatAfterMs ?? 10_000;
    this.sameObjectGapMs = opts.sameObjectGapMs ?? 4_000;
  }

  /** This frame's hazards (pickObstacles: biggest first). Returns the one to speak now, if any. */
  push(obstacles: SeenObject[] | SeenObject | null, now: number): SeenObject | null {
    const list = obstacles === null ? [] : Array.isArray(obstacles) ? obstacles : [obstacles];
    this.history = [...this.history, new Set(list.map((o) => o.spoken))].slice(-this.windowFrames);
    for (const obstacle of list) {
      const hits = this.history.filter((frame) => frame.has(obstacle.spoken)).length;
      const instant = obstacle.inPath && obstacle.confidence >= PERCEPTION_THRESHOLDS.instant;
      if (hits < this.minHits && !instant) continue;
      const last = this.last;
      if (last && last.spoken === obstacle.spoken) {
        const since = now - last.at;
        if (since < this.sameObjectGapMs) continue;
        if (last.direction === obstacle.direction && since < this.repeatAfterMs) continue;
      }
      this.last = { spoken: obstacle.spoken, direction: obstacle.direction, at: now };
      return obstacle;
    }
    return null;
  }

  reset(): void {
    this.history = [];
    this.last = null;
  }
}

/** An obstacle in the way this close (about two seconds of walking) is an imminent hazard. */
export const CRITICAL_FEET = 10;

/**
 * Final submission: which obstacle alerts may interrupt a navigation
 * instruction. Critical: in the way (blocking, or needing a sidestep) within
 * CRITICAL_FEET, or straight ahead with no distance (usually because it is
 * so close it runs off the bottom of the frame). Everything else — off to
 * the side, or still far — is a routine description that waits its turn.
 */
export function isCriticalHazard(alert: DetectedAlert): boolean {
  const g = alert.guidance;
  if (!g) return alert.kind === "obstacle" && alert.direction === "ahead";
  if (g.kind === "beside") return false;
  return g.distanceFeet <= CRITICAL_FEET;
}
