import {
  VISIBILITY_THRESHOLDS,
  VisibilityMonitor,
  assessVisibility,
  lowVisionSnoozed,
  resetLowVisionSnooze,
  snoozeLowVisionWarnings,
} from "./visibility.ts";

const W = 60;
const H = 80;

/** An RGBA frame whose grey level comes from `level(x, y)`. */
function frame(level: (x: number, y: number) => number): Uint8Array {
  const data = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const v = Math.max(0, Math.min(255, level(x, y)));
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
  }
  return data;
}

/** Detail: a checkerboard of two grey levels around `mean`. */
const textured = (mean: number, swing = 40) => frame((x, y) => mean + ((x + y) % 2 === 0 ? swing : -swing));

describe("assessVisibility", () => {
  it("accepts a bright frame with detail", () => {
    expect(assessVisibility(textured(120), W, H).visibility).toBe("ok");
  });

  it("calls a very dark frame dark, even with some texture", () => {
    expect(assessVisibility(textured(10, 8), W, H).visibility).toBe("dark");
    expect(assessVisibility(frame(() => 0), W, H).visibility).toBe("dark");
  });

  it("calls a dim frame dim", () => {
    const reading = assessVisibility(textured(45, 20), W, H);
    expect(reading.visibility).toBe("dim");
    expect(reading.meanLuma).toBeLessThanOrEqual(VISIBILITY_THRESHOLDS.dim);
  });

  it("calls a bright but flat frame blocked (lens covered, or a wall against it)", () => {
    expect(assessVisibility(frame(() => 140), W, H).visibility).toBe("blocked");
    expect(assessVisibility(frame((x) => 140 + (x % 2)), W, H).visibility).toBe("blocked");
  });

  it("a plain but real surface with a little texture is not 'blocked' (2026-11-23)", () => {
    expect(assessVisibility(textured(140, 8), W, H).visibility).toBe("ok");
  });

  it("treats an empty buffer as blocked rather than crashing", () => {
    expect(assessVisibility(new Uint8Array(0), 0, 0).visibility).toBe("blocked");
  });

  it("reads the colour channels as brightness (green counts most)", () => {
    const data = new Uint8Array(W * H * 4);
    for (let p = 0; p < W * H; p++) {
      data[p * 4 + 1] = (p % 2) * 160; // green only, alternating
      data[p * 4 + 3] = 255;
    }
    const reading = assessVisibility(data, W, H);
    expect(reading.meanLuma).toBeCloseTo(0.587 * 80, 0);
    expect(reading.visibility).toBe("dim");
  });
});

describe("VisibilityMonitor", () => {
  beforeEach(() => resetLowVisionSnooze());

  it("warns once, after 4 unusable frames in a row", () => {
    const m = new VisibilityMonitor();
    expect(m.push("dark", 1000)).toBeNull();
    expect(m.low).toBe(false); // one bad frame isn't shown
    expect(m.push("dark", 2000)).toBeNull();
    expect(m.push("blocked", 3000)).toBeNull();
    expect(m.low).toBe(true);
    expect(m.push("dark", 4000)).toBe("warn");
    expect(m.push("dark", 5000)).toBeNull();
  });

  it("dim light is never a warning: the detector still works there (2026-11-23)", () => {
    const m = new VisibilityMonitor(2);
    for (let t = 0; t < 10; t++) expect(m.push("dim", t * 1000)).toBeNull();
    expect(m.low).toBe(false);
  });

  it("ignores a short dark spell, and one good frame starts the count over", () => {
    const m = new VisibilityMonitor();
    m.push("dark", 1000);
    m.push("dark", 2000);
    m.push("dark", 3000);
    expect(m.push("ok", 4000)).toBeNull();
    expect(m.low).toBe(false);
    m.push("dark", 5000);
    m.push("dark", 6000);
    expect(m.push("dark", 7000)).toBeNull();
    expect(m.push("dark", 8000)).toBe("warn");
  });

  it("can warn again after the view recovers and is lost once more", () => {
    const m = new VisibilityMonitor(2);
    m.push("dark", 1);
    expect(m.push("dark", 2)).toBe("warn");
    m.push("ok", 3);
    m.push("dark", 4);
    expect(m.push("dark", 5)).toBe("warn");
  });

  it("stays quiet while snoozed after the user declined the call, then speaks up again", () => {
    snoozeLowVisionWarnings(0, 120_000);
    const m = new VisibilityMonitor(2);
    m.push("dark", 1000);
    expect(m.push("dark", 2000)).toBeNull();
    expect(m.low).toBe(true); // still shown on screen
    expect(lowVisionSnoozed(119_999)).toBe(true);
    expect(lowVisionSnoozed(120_000)).toBe(false);
    expect(m.push("dark", 121_000)).toBe("warn");
  });
});
