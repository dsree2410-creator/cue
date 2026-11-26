import { GUIDE_INSET, guideRegion } from "./guide.ts";

describe("guideRegion (PS13)", () => {
  const photo = { width: 3000, height: 4000 }; // portrait 3:4

  it("insets the box from the whole photo when the preview has the photo's shape", () => {
    expect(guideRegion(photo, { width: 300, height: 400 })).toEqual({ left: 300, top: 400, width: 2400, height: 3200 });
    expect(guideRegion(photo, null)).toEqual({ left: 300, top: 400, width: 2400, height: 3200 });
  });

  it("follows the preview when it shows only a wide middle band of a tall photo", () => {
    // A 360×260 preview of a 3000×4000 photo shows its full width and the middle 2167 px of its height.
    const r = guideRegion(photo, { width: 360, height: 260 });
    expect(r.width).toBe(2400);
    expect(r.height).toBe(Math.round(((260 / 360) * 3000) * (1 - 2 * GUIDE_INSET)));
    expect(r.top).toBe(Math.round((4000 - r.height) / 2));
  });

  it("stays inside the photo", () => {
    const r = guideRegion({ width: 640, height: 480 }, { width: 400, height: 160 });
    expect(r.left).toBeGreaterThanOrEqual(0);
    expect(r.top).toBeGreaterThanOrEqual(0);
    expect(r.left + r.width).toBeLessThanOrEqual(640);
    expect(r.top + r.height).toBeLessThanOrEqual(480);
  });
});
