// Distance and sidestep from one camera frame (P7, revised 2026-10-04: the
// product owner asked for spoken feet, e.g. "Sofa ahead, move three feet
// right").
//
// One phone camera has no depth sensor, so this is the standard monocular
// estimate (docs/perception-research.md §4.1): an object of known typical
// size that looks N pixels tall is about size × focalLength / N away. Its
// error is large (±20–40% for people, worse for chairs and other things
// whose size varies), so every rounding below leans the safe way: the
// distance rounds *down* (nearer than it may be) and a sidestep rounds *up*
// (further than may be needed).
//
// Pure: no React, no native modules, unit-tested off-device.
import type { ObstacleGuidance } from "@/speech/formatAlert.ts";
import type { Box } from "./obstacles.ts";

export const FEET_PER_METRE = 3.28084;

export const GEOMETRY = {
  /** Used when the photo carries no focal length: a typical phone main camera (≈ 26 mm equivalent). */
  defaultFocal35mm: 26,
  /**
   * The USB camera on the user's glasses (it writes no EXIF). Typical small
   * wide-angle UVC modules see about 100° across the diagonal, ≈ 18 mm
   * equivalent (21.6 mm / tan(50°)). Replace with the real lens's figure
   * once the exact camera is known.
   */
  glassesFocal35mm: 18,
  /** A 35 mm frame's diagonal; "35 mm-equivalent" focal lengths are relative to it. */
  fullFrameDiagonalMm: 43.27,
  /** A box this close to a frame edge is cut off by it, so that dimension can't be measured. */
  edgeMargin: 0.02,
  /** How far either side of the user's centre line must be clear to walk past: half a body plus room. */
  clearanceM: 0.45,
  /** Beyond this the estimate means little; distances are capped here. */
  maxDistanceM: 9,
} as const;

/** Focal length in pixels of the frame the model saw (assumes the photo is the camera's full field of view). */
export function focalLengthPx(frameWidth: number, frameHeight: number, focal35mm: number): number {
  return (focal35mm * Math.hypot(frameWidth, frameHeight)) / GEOMETRY.fullFrameDiagonalMm;
}

export interface ObjectGeometry {
  /** Straight-ahead distance to the object, metres; null when the box is cut off on every side that could measure it. */
  distanceM: number | null;
  /** Object's left and right edges relative to the camera's centre line, metres (negative = left). */
  leftM: number | null;
  rightM: number | null;
  /** The box runs off the frame on that side: the object may extend further than seen. */
  cutLeft: boolean;
  cutRight: boolean;
}

export function estimateGeometry(
  box: Box,
  frameWidth: number,
  frameHeight: number,
  size: { heightM: number; widthM: number },
  focal35mm: number = GEOMETRY.defaultFocal35mm,
): ObjectGeometry {
  const f = focalLengthPx(frameWidth, frameHeight, focal35mm);
  const mx = frameWidth * GEOMETRY.edgeMargin;
  const my = frameHeight * GEOMETRY.edgeMargin;
  const cutLeft = box.xmin <= mx;
  const cutRight = box.xmax >= frameWidth - mx;
  const cutTop = box.ymin <= my;
  const cutBottom = box.ymax >= frameHeight - my;
  const hPx = box.ymax - box.ymin;
  const wPx = box.xmax - box.xmin;

  // Height first: it changes least with which way the object is turned.
  let distanceM: number | null = null;
  if (!cutTop && !cutBottom && hPx > 0) distanceM = (size.heightM * f) / hPx;
  else if (!cutLeft && !cutRight && wPx > 0) distanceM = (size.widthM * f) / wPx;
  if (distanceM === null) return { distanceM: null, leftM: null, rightM: null, cutLeft, cutRight };

  distanceM = Math.min(distanceM, GEOMETRY.maxDistanceM);
  const cx = frameWidth / 2;
  return {
    distanceM,
    leftM: ((box.xmin - cx) * distanceM) / f,
    rightM: ((box.xmax - cx) * distanceM) / f,
    cutLeft,
    cutRight,
  };
}

/** Nearer rather than further: round down, never below one foot. */
export function distanceFeet(metres: number): number {
  return Math.max(1, Math.floor(metres * FEET_PER_METRE));
}

/** Further rather than nearer: round up, never below one foot. */
export function sidestepFeet(metres: number): number {
  return Math.max(1, Math.ceil(metres * FEET_PER_METRE));
}

/**
 * What to tell the user about one object: how far, and if it is in the way,
 * which way to step and how far to clear it. null when no distance could
 * be estimated (the alert then falls back to direction only).
 */
export function guidanceFor(g: ObjectGeometry): ObstacleGuidance | null {
  if (g.distanceM === null || g.leftM === null || g.rightM === null) return null;
  const feet = distanceFeet(g.distanceM);
  const c = GEOMETRY.clearanceM;
  const inTheWay = g.leftM < c && g.rightM > -c;
  if (!inTheWay) return { kind: "beside", distanceFeet: feet };

  // A side cut off by the frame edge may go on further: never send the user that way.
  const options: { side: "left" | "right"; metres: number }[] = [];
  if (!g.cutRight) options.push({ side: "right", metres: g.rightM + c });
  if (!g.cutLeft) options.push({ side: "left", metres: c - g.leftM });
  if (!options.length) return { kind: "blocked", distanceFeet: feet };
  const best = options.sort((a, b) => a.metres - b.metres)[0]!;
  return { kind: "sidestep", side: best.side, feet: sidestepFeet(best.metres), distanceFeet: feet };
}
