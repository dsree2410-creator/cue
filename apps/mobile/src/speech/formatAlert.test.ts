import { DEMO_ALERTS, formatAlert } from "./formatAlert.ts";
import { SCRIPT } from "@/copy/script.ts";

// Golden tests: every one of the 18 strings in the prototype's SCRIPT
// constant (6 alerts × brief/normal/detailed) must come out of formatAlert
// byte-for-byte, given the DEMO_ALERTS fixture that mirrors the design's
// demo parameters (Section 7).
describe("formatAlert golden tests (prototype SCRIPT)", () => {
  it("has one DEMO_ALERTS entry per SCRIPT entry, in the same order", () => {
    expect(DEMO_ALERTS).toHaveLength(SCRIPT.length);
  });

  it.each(SCRIPT.map((entry, i) => [i, entry] as const))("SCRIPT[%i] (%s) matches on all three detail levels", (i, expected) => {
    const alert = DEMO_ALERTS[i]!;

    const brief = formatAlert(alert, "brief");
    expect(brief.title).toBe(expected.title);
    expect(brief.sentence).toBe(expected.brief);
    expect(brief.tone).toBe(expected.tone);
    expect(brief.icon).toBe(expected.icon);

    const normal = formatAlert(alert, "normal");
    expect(normal.sentence).toBe(expected.normal);

    const detailed = formatAlert(alert, "detailed");
    expect(detailed.sentence).toBe(expected.detailed);
  });

  it("reproduces exactly 18 distinct strings across the full script", () => {
    const all = SCRIPT.flatMap((s) => [s.brief, s.normal, s.detailed]);
    expect(all).toHaveLength(18);
    const produced = DEMO_ALERTS.flatMap((a) => (["brief", "normal", "detailed"] as const).map((d) => formatAlert(a, d).sentence));
    expect(produced).toEqual(all);
  });
});

describe("formatAlert generalizes beyond the demo fixture", () => {
  it("pluralizes 'meter' correctly for step-down at 1 vs other distances", () => {
    expect(formatAlert({ kind: "step-down", distanceMeters: 1, heightCm: 10 }, "brief").sentence).toBe("Kerb, 1 meter.");
    expect(formatAlert({ kind: "step-down", distanceMeters: 3, heightCm: 10 }, "brief").sentence).toBe("Kerb, 3 meters.");
  });

  it("reflects a different obstacle label and distance", () => {
    const result = formatAlert({ kind: "obstacle", distanceMeters: 6, direction: "right", label: "Bicycle" }, "normal");
    expect(result.sentence).toBe("Bicycle detected 6 meters ahead.");
  });
});
