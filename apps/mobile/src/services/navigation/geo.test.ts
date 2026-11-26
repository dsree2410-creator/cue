import { bearingDegrees, clockPosition, decodePolyline, distanceMeters, moveTowards, offset, projectOnSegment } from "./geo.ts";

// Two points on a Hyderabad street, about 111 m apart north–south.
const A = { latitude: 17.4, longitude: 78.45 };
const B = { latitude: 17.401, longitude: 78.45 };

describe("geo (navigation step A)", () => {
  it("measures distances in metres", () => {
    expect(distanceMeters(A, B)).toBeCloseTo(111.2, 0);
    expect(distanceMeters(A, A)).toBe(0);
  });

  it("gives compass bearings", () => {
    expect(bearingDegrees(A, B)).toBeCloseTo(0, 3);
    expect(bearingDegrees(B, A)).toBeCloseTo(180, 3);
    expect(bearingDegrees(A, { latitude: 17.4, longitude: 78.451 })).toBeCloseTo(90, 1);
  });

  it("moves and offsets points", () => {
    expect(distanceMeters(A, moveTowards(A, B, 50))).toBeCloseTo(50, 0);
    expect(moveTowards(A, B, 500)).toEqual(B);
    const east = offset(A, 90, 30);
    expect(distanceMeters(A, east)).toBeCloseTo(30, 1);
    expect(bearingDegrees(A, east)).toBeCloseTo(90, 1);
  });

  it("projects a point onto a segment", () => {
    const beside = offset(moveTowards(A, B, 40), 90, 10); // 40 m along, 10 m to the east
    const r = projectOnSegment(beside, A, B);
    expect(r.distance).toBeCloseTo(10, 0);
    expect(r.along).toBeCloseTo(40, 0);
    // Before the start: clamps to A.
    expect(projectOnSegment(offset(A, 180, 20), A, B).along).toBe(0);
  });

  it("decodes Google's polyline format", () => {
    // Google's documented example.
    expect(decodePolyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@")).toEqual([
      { latitude: 38.5, longitude: -120.2 },
      { latitude: 40.7, longitude: -120.95 },
      { latitude: 43.252, longitude: -126.453 },
    ]);
    expect(decodePolyline("")).toEqual([]);
  });

  it("turns a bearing into a clock position", () => {
    expect(clockPosition(0, 0)).toBe(12);
    expect(clockPosition(90, 0)).toBe(3);
    expect(clockPosition(180, 0)).toBe(6);
    expect(clockPosition(270, 0)).toBe(9);
    expect(clockPosition(10, 350)).toBe(1);
    expect(clockPosition(350, 10)).toBe(11);
  });
});
