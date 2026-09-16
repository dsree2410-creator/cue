import type { SavedPlaceRecord } from "@/services/contracts/backend.ts";
import { SimulatedRouteGuide } from "./routeGuide.ts";

function place(overrides: Partial<SavedPlaceRecord>): SavedPlaceRecord {
  return { id: "x", label: "X", icon: "map-pin", addressText: "Somewhere", latitude: 0, longitude: 0, sortOrder: 0, ...overrides };
}

describe("SimulatedRouteGuide", () => {
  it("matches the prototype's known ETAs for seeded places", () => {
    const guide = new SimulatedRouteGuide();
    expect(guide.getRouteSummary(place({ id: "home", addressText: "Jayanagar 4th Block" }))).toEqual({
      addressLabel: "Jayanagar 4th Block",
      etaLabel: "14 min walk",
    });
    expect(guide.getRouteSummary(place({ id: "office" })).etaLabel).toBe("8 min walk");
    expect(guide.getRouteSummary(place({ id: "metro" })).etaLabel).toBe("12 min walk");
    expect(guide.getRouteSummary(place({ id: "coffee" })).etaLabel).toBe("5 min walk");
  });

  it("derives a stable deterministic ETA for an unrecognized place id", () => {
    const guide = new SimulatedRouteGuide();
    const first = guide.getRouteSummary(place({ id: "gym-1" }));
    const second = guide.getRouteSummary(place({ id: "gym-1" }));
    expect(first).toEqual(second);
    expect(first.etaLabel).toMatch(/^\d+ min walk$/);
  });

  it("passes through the place's address as the label", () => {
    const guide = new SimulatedRouteGuide();
    const summary = guide.getRouteSummary(place({ id: "clinic", addressText: "Dr Rao's clinic" }));
    expect(summary.addressLabel).toBe("Dr Rao's clinic");
  });
});
