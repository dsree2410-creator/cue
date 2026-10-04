import { COCO_CLASS_TABLE } from "./cocoLabels.ts";
import { GEOMETRY, distanceFeet, estimateGeometry, focalLengthPx, guidanceFor, sidestepFeet } from "./geometry.ts";

// The frame the model sees: a 640×480 photo decoded upright and downscaled.
const W = 360;
const H = 480;
const F = focalLengthPx(W, H, 26); // 26 × 600 / 43.27 ≈ 360.5 px
const CX = W / 2;

/** A box for an object of the given real size, at `z` metres, its centre `x` metres right of the camera. */
function boxFor(heightM: number, widthM: number, z: number, x: number, bottomY = 400) {
  const h = (heightM * F) / z;
  const halfW = (widthM * F) / z / 2;
  const cx = CX + (x * F) / z;
  return { xmin: cx - halfW, xmax: cx + halfW, ymin: bottomY - h, ymax: bottomY };
}

describe("focalLengthPx", () => {
  it("converts a 35 mm-equivalent focal length to pixels of the model's frame", () => {
    expect(F).toBeCloseTo(360.5, 0);
    // Doubling the frame doubles the pixels per radian.
    expect(focalLengthPx(2 * W, 2 * H, 26)).toBeCloseTo(2 * F);
  });
});

describe("estimateGeometry", () => {
  const sofa = COCO_CLASS_TABLE.couch!;

  it("recovers distance and edges for an object of the assumed size", () => {
    const g = estimateGeometry(boxFor(sofa.heightM, sofa.widthM, 3.5, 0.2), W, H, sofa);
    expect(g.distanceM).toBeCloseTo(3.5);
    expect(g.leftM).toBeCloseTo(0.2 - 1.0);
    expect(g.rightM).toBeCloseTo(0.2 + 1.0);
    expect(g.cutLeft || g.cutRight).toBe(false);
  });

  it("falls back to width when the top or bottom is cut off by the frame", () => {
    const box = { ...boxFor(sofa.heightM, sofa.widthM, 3.5, 0), ymax: H };
    expect(estimateGeometry(box, W, H, sofa).distanceM).toBeCloseTo(3.5);
  });

  it("gives up rather than guess when the box is cut off on every side", () => {
    expect(estimateGeometry({ xmin: 0, ymin: 0, xmax: W, ymax: H }, W, H, sofa).distanceM).toBeNull();
  });

  it("caps far estimates", () => {
    expect(estimateGeometry({ xmin: 170, ymin: 200, xmax: 172, ymax: 202 }, W, H, sofa).distanceM).toBe(GEOMETRY.maxDistanceM);
  });

  it("uses the photo's own focal length", () => {
    const person = COCO_CLASS_TABLE.person!;
    const box = boxFor(person.heightM, person.widthM, 3, 0);
    // A longer lens makes the same box mean a further object.
    expect(estimateGeometry(box, W, H, person, 52).distanceM).toBeCloseTo(6);
  });
});

describe("rounding leans the safe way", () => {
  it("rounds distance down and sidesteps up, never below one foot", () => {
    expect(distanceFeet(2.5)).toBe(8); // 8.2 ft
    expect(sidestepFeet(0.95)).toBe(4); // 3.1 ft
    expect(distanceFeet(0.1)).toBe(1);
    expect(sidestepFeet(0.01)).toBe(1);
  });
});

describe("guidanceFor", () => {
  const edges = (leftM: number, rightM: number, cut: { cutLeft?: boolean; cutRight?: boolean } = {}) => ({
    distanceM: 2.5,
    leftM,
    rightM,
    cutLeft: cut.cutLeft ?? false,
    cutRight: cut.cutRight ?? false,
  });

  it("steps toward the nearer clear side, past the object plus clearance", () => {
    // Sofa from 0.3 m left to 1.7 m right: going left needs 0.3 + 0.45 = 0.75 m (2.5 ft → 3).
    expect(guidanceFor(edges(-0.3, 1.7))).toEqual({ kind: "sidestep", side: "left", feet: 3, distanceFeet: 8 });
    // Mirror image steps right.
    expect(guidanceFor(edges(-1.7, 0.3))).toEqual({ kind: "sidestep", side: "right", feet: 3, distanceFeet: 8 });
  });

  it("never sends the user toward a side the frame cuts off", () => {
    const g = guidanceFor(edges(-0.3, 1.7, { cutLeft: true }));
    expect(g).toEqual({ kind: "sidestep", side: "right", feet: 8, distanceFeet: 8 }); // 1.7 + 0.45 = 2.15 m
  });

  it("reports the way blocked when both sides run off the frame", () => {
    expect(guidanceFor(edges(-2, 2, { cutLeft: true, cutRight: true }))).toEqual({ kind: "blocked", distanceFeet: 8 });
  });

  it("does not ask for a sidestep when the object is clear of the user's path", () => {
    expect(guidanceFor(edges(0.6, 1.2))).toEqual({ kind: "beside", distanceFeet: 8 });
    expect(guidanceFor(edges(-1.2, -0.5))).toEqual({ kind: "beside", distanceFeet: 8 });
  });

  it("has nothing to say without a distance", () => {
    expect(guidanceFor({ distanceM: null, leftM: null, rightM: null, cutLeft: true, cutRight: true })).toBeNull();
  });
});
