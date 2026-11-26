import { CLIP_NORMALIZE, DoorAnnouncer, cropColumns, doorScore, findDoor, DOOR_THRESHOLDS, type RgbaImage } from "./doors.ts";
import fixture from "./doors.fixture.json";

// doors.fixture.json: two real photos (a front door, a living room) run through
// the exact CLIP .pte the phone downloads, with CLIP's normalisation, in
// ExecuTorch's Python runtime (scripts/clip-door-prompts). doorScore there: 0.9419 and 0.0116.

describe("doorScore", () => {
  it("matches the Python check on the phone's own model output", () => {
    expect(doorScore(fixture.door.embedding)).toBeCloseTo(fixture.door.doorScore, 3);
    expect(doorScore(fixture.room.embedding)).toBeCloseTo(fixture.room.doorScore, 3);
    expect(doorScore(fixture.door.embedding)).toBeGreaterThan(DOOR_THRESHOLDS.door);
    expect(doorScore(fixture.room.embedding)).toBeLessThan(DOOR_THRESHOLDS.door);
  });

  it("doesn't depend on the embedding's length (it is normalised first)", () => {
    const scaled = fixture.door.embedding.map((v) => v * 7);
    expect(doorScore(scaled)).toBeCloseTo(fixture.door.doorScore, 3);
  });
});

describe("CLIP_NORMALIZE", () => {
  it("turns 0–255 pixels into CLIP's normalised values", () => {
    // mid-grey red channel: (128/255 - mean) / std
    expect(128 * CLIP_NORMALIZE.alpha[0]! + CLIP_NORMALIZE.beta[0]!).toBeCloseTo((128 / 255 - 0.48145466) / 0.26862954, 5);
  });
});

function image(width: number, height: number): RgbaImage {
  const data = new Uint8Array(width * height * 4);
  for (let x = 0; x < width; x++) for (let y = 0; y < height; y++) data[(y * width + x) * 4] = x; // red = column number
  return { data, width, height, format: "rgba", layout: "hwc" };
}

describe("cropColumns", () => {
  it("cuts a vertical slice, row by row", () => {
    const c = cropColumns(image(10, 2), 0.5, 1);
    expect(c.width).toBe(5);
    expect(c.height).toBe(2);
    expect(Array.from({ length: 5 }, (_, x) => c.data[x * 4])).toEqual([5, 6, 7, 8, 9]);
    expect(c.data[(1 * 5 + 0) * 4]).toBe(5); // second row starts at column 5 too
  });
});

describe("findDoor", () => {
  const img = image(12, 4);
  const firstColumn = (i: RgbaImage) => i.data[0]!;

  it("no hint of a door: one model run only (speed), no door, the score for diagnostics", async () => {
    const embed = jest.fn(async () => fixture.room.embedding);
    const result = await findDoor(img, embed);
    expect(result.direction).toBeNull();
    expect(result.score).toBeCloseTo(fixture.room.doorScore, 3);
    expect(embed).toHaveBeenCalledTimes(1);
  });

  it("a hint of a door in the wide view: the halves are checked, and the side found", async () => {
    // The whole view scores a little (a small door); the right half (from column 6) shows it clearly.
    const hinted = fixture.room.embedding.map((v, i) => v + 0.6 * fixture.door.embedding[i]!);
    expect(doorScore(hinted)).toBeGreaterThan(DOOR_THRESHOLDS.hint);
    const embed = jest.fn(async (i: RgbaImage) => (i.width === 12 ? hinted : firstColumn(i) === 6 ? fixture.door.embedding : fixture.room.embedding));
    await expect(findDoor(img, embed)).resolves.toMatchObject({ direction: "right" });
    expect(embed).toHaveBeenCalledTimes(4);
  });
});

describe("DoorAnnouncer", () => {
  it("needs the door in 2 of the last 3 checks, then doesn't repeat the same side for 15 s", () => {
    const a = new DoorAnnouncer();
    expect(a.push("ahead", 0)).toBeNull();
    expect(a.push("ahead", 3000)).toBe("ahead");
    expect(a.push("ahead", 10_000)).toBeNull();
    expect(a.push("ahead", 18_001)).toBe("ahead");
  });

  it("one check that is sure of the door is enough", () => {
    expect(new DoorAnnouncer().push("left", 0, 0.9)).toBe("left");
  });

  it("a single unsure sighting is not enough", () => {
    const a = new DoorAnnouncer();
    expect(a.push("left", 0)).toBeNull();
    expect(a.push(null, 3000)).toBeNull();
    expect(a.push(null, 6000)).toBeNull();
    expect(a.push("left", 9000)).toBeNull();
  });
});
