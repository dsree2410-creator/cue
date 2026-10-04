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

describe("formatAlert — P4 'ahead' and real-camera (distance-free) obstacles", () => {
  it("speaks the §6 'straight ahead' copy for demo-style alerts", () => {
    expect(formatAlert({ kind: "obstacle", distanceMeters: 2, direction: "ahead", label: "Chair" }, "detailed").sentence).toBe(
      "Chair detected 2 meters straight ahead.",
    );
    expect(formatAlert({ kind: "arriving", direction: "ahead", steps: 5 }, "normal").sentence).toBe(
      "You have arrived. Entrance is straight ahead.",
    );
    expect(formatAlert({ kind: "arriving", direction: "ahead", steps: 5 }, "detailed").sentence).toBe(
      "You have arrived. The entrance is straight ahead, five steps.",
    );
  });

  it("never invents a distance when the detection has none", () => {
    const left = { kind: "obstacle", direction: "left", label: "Chair" } as const;
    expect(formatAlert(left, "brief").sentence).toBe("Chair, left.");
    expect(formatAlert(left, "normal").sentence).toBe("Chair ahead, on your left.");
    expect(formatAlert(left, "detailed").sentence).toBe("Chair detected ahead, slightly to your left.");

    const ahead = { kind: "obstacle", direction: "ahead", label: "Person" } as const;
    expect(formatAlert(ahead, "brief").sentence).toBe("Person, ahead.");
    expect(formatAlert(ahead, "normal").sentence).toBe("Person straight ahead.");
    expect(formatAlert(ahead, "detailed").sentence).toBe("Person detected straight ahead.");

    for (const d of ["brief", "normal", "detailed"] as const) {
      expect(formatAlert(left, d).sentence).not.toMatch(/meter|\d/);
    }
    expect(formatAlert(left, "normal").title).toBe("Obstacle Ahead");
  });
});

describe("formatAlert — camera obstacles measured in feet", () => {
  const sofa = (guidance: import("./formatAlert.ts").ObstacleGuidance) =>
    ({ kind: "obstacle", direction: "ahead", label: "Sofa", guidance }) as const;

  it("tells the user which way to step and how far (the product owner's example)", () => {
    const g = { kind: "sidestep", side: "right", feet: 3, distanceFeet: 8 } as const;
    expect(formatAlert(sofa(g), "normal").sentence).toBe("Sofa ahead, move three feet right.");
    expect(formatAlert(sofa(g), "brief").sentence).toBe("Sofa, move three feet right.");
    expect(formatAlert(sofa(g), "detailed").sentence).toBe("Sofa about eight feet ahead. Move three feet right to pass it.");
    expect(formatAlert(sofa(g), "normal").title).toBe("Obstacle Ahead");
  });

  it("says 'one foot' and uses digits from ten up", () => {
    const g = { kind: "sidestep", side: "left", feet: 1, distanceFeet: 12 } as const;
    expect(formatAlert(sofa(g), "normal").sentence).toBe("Sofa ahead, move one foot left.");
    expect(formatAlert(sofa(g), "detailed").sentence).toBe("Sofa about 12 feet ahead. Move one foot left to pass it.");
  });

  it("warns when there is no measurable way around", () => {
    const g = { kind: "blocked", distanceFeet: 4 } as const;
    expect(formatAlert(sofa(g), "normal").sentence).toBe("Sofa ahead, about four feet, blocking the way.");
    expect(formatAlert(sofa(g), "detailed").sentence).toBe("Sofa about four feet ahead, blocking the way. Stop and find a way around.");
  });

  it("gives distance and side for a hazard that is not in the way", () => {
    const chair = { kind: "obstacle", direction: "left", label: "Chair", guidance: { kind: "beside", distanceFeet: 6 } } as const;
    expect(formatAlert(chair, "brief").sentence).toBe("Chair, left, six feet.");
    expect(formatAlert(chair, "normal").sentence).toBe("Chair on your left, about six feet away.");
    expect(formatAlert(chair, "detailed").sentence).toBe("Chair about six feet away, on your left. It is not in your way.");
  });
});
