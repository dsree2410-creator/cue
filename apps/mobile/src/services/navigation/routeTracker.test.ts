import { moveTowards, offset, type LatLng } from "./geo.ts";
import { speakable, toWalkingRoute, type WalkingRoute } from "./route.ts";
import { RouteTracker, type TrackEvent } from "./routeTracker.ts";
import { eventSentence, routeCopy, spokenDistance } from "./routeSpeech.ts";

// An L-shaped walk: 200 m north, then turn right and 100 m east.
const START: LatLng = { latitude: 17.4, longitude: 78.45 };
const CORNER = offset(START, 0, 200);
const END = offset(CORNER, 90, 100);
const ROUTE: WalkingRoute = {
  distanceMeters: 300,
  durationSeconds: 240,
  warnings: [],
  steps: [
    { instruction: "Head north on Road No. 12", maneuver: "DEPART", distanceMeters: 200, path: [START, CORNER] },
    { instruction: "Turn right onto MG Road", maneuver: "TURN_RIGHT", distanceMeters: 100, path: [CORNER, END] },
  ],
};

/** Walk from a to b in `every`-metre steps, collecting events. */
function walk(t: RouteTracker, a: LatLng, b: LatLng, every = 2, sideways = 0): TrackEvent[] {
  const events: TrackEvent[] = [];
  for (let m = 0; ; m += every) {
    const p = moveTowards(a, b, m);
    events.push(...t.update(sideways ? offset(p, 90, sideways) : p));
    if (p.latitude === b.latitude && p.longitude === b.longitude) break;
  }
  return events;
}

describe("RouteTracker (navigation step A)", () => {
  it("announces the turn ahead, near and now — once each — then arrival", () => {
    const t = new RouteTracker(ROUTE);
    expect(t.totalMeters).toBeCloseTo(300, 0);
    const events = [...walk(t, START, CORNER), ...walk(t, CORNER, END)];
    expect(events.map((e) => e.kind)).toEqual(["continue", "near", "now", "arrived"]);
    expect(events[0]).toMatchObject({ kind: "continue", instruction: "Turn right onto MG Road" });
    expect(eventSentence(events[0]!)).toBe("Continue 200 metres, then turn right onto MG Road.");
    expect(eventSentence(events[1]!)).toMatch(/^In (30|25) metres, turn right onto MG Road\.$/);
    expect(eventSentence(events[2]!)).toBe("Now, turn right onto MG Road.");
  });

  it("follows a walker a few metres off the line (normal GPS error) without calling it off route", () => {
    const t = new RouteTracker(ROUTE);
    const events = walk(t, START, CORNER, 5, 12);
    expect(events.some((e) => e.kind === "offRoute")).toBe(false);
    expect(t.remainingMeters).toBeLessThan(120);
  });

  it("calls off route only after several far fixes, and notices coming back", () => {
    const t = new RouteTracker(ROUTE);
    walk(t, START, moveTowards(START, CORNER, 50));
    const away = offset(moveTowards(START, CORNER, 50), 270, 60);
    expect(t.update(away)).toEqual([]);
    expect(t.update(away)).toEqual([]);
    expect(t.update(away)).toEqual([{ kind: "offRoute" }]);
    expect(t.update(away)).toEqual([]); // said once
    expect(t.isOffRoute).toBe(true);
    expect(t.update(moveTowards(START, CORNER, 52)).map((e) => e.kind)).toContain("backOnRoute");
  });

  it("ignores inaccurate fixes and says GPS is weak once", () => {
    const t = new RouteTracker(ROUTE);
    const far = offset(START, 270, 500);
    expect(t.update({ ...far, accuracyMeters: 120 })).toEqual([{ kind: "weakGps" }]);
    expect(t.update({ ...far, accuracyMeters: 120 })).toEqual([]);
    expect(t.progressMeters).toBe(0);
  });

  it("does not jump back to an earlier leg where the route doubles back", () => {
    // Out 100 m north and back south along the same street.
    const top = offset(START, 0, 100);
    const t = new RouteTracker({
      distanceMeters: 200,
      durationSeconds: 150,
      warnings: [],
      steps: [
        { instruction: "Head north", maneuver: "", distanceMeters: 100, path: [START, top] },
        { instruction: "Make a U-turn", maneuver: "UTURN_LEFT", distanceMeters: 60, path: [top, offset(top, 180, 60)] },
      ],
    });
    walk(t, START, top, 5);
    walk(t, top, offset(top, 180, 30), 5);
    expect(t.progressMeters).toBeGreaterThan(120);
  });

  it("states where things stand, for Repeat", () => {
    const t = new RouteTracker(ROUTE);
    walk(t, START, moveTowards(START, CORNER, 100));
    expect(routeCopy.status("Office", t.remainingMeters, t.nextTurn())).toBe("200 metres to Office. Next, turn right onto MG Road in 100 metres.");
  });
});

describe("spoken distances", () => {
  it.each([
    [3, "5 metres"],
    [12, "10 metres"],
    [27, "30 metres"],
    [140, "150 metres"],
    [980, "1000 metres"],
    [1000, "1 kilometre"],
    [2340, "2.3 kilometres"],
  ])("%d m → %s", (m, s) => expect(spokenDistance(m)).toBe(s));
});

describe("toWalkingRoute", () => {
  it("decodes steps and tidies Google's instructions", () => {
    const route = toWalkingRoute({
      distanceMeters: 300,
      durationSeconds: 240,
      polyline: "",
      steps: [
        { instruction: "Turn left onto MG Road\nRestricted usage road", maneuver: "TURN_LEFT", distanceMeters: 300, polyline: "", start: START, end: END },
      ],
    });
    expect(route.steps[0]).toEqual({ instruction: "Turn left onto MG Road", maneuver: "TURN_LEFT", distanceMeters: 300, path: [START, END] });
    expect(route.warnings).toEqual([]);
  });
});

describe("speakable (street names said in full)", () => {
  it("expands Indian street short forms and reads a slash as 'or'", () => {
    expect(speakable("Turn left at S.R.K.S Vidayalaya High Sch onto VV Nagar Rd/VV Nagar Bus Stand Rd")).toBe(
      "Turn left at S.R.K.S Vidayalaya High School onto VV Nagar Road or VV Nagar Bus Stand Road",
    );
    expect(speakable("Head north on Rd. No. 12 near Apollo Hosp")).toBe("Head north on Road No. 12 near Apollo Hospital");
    // Words that only start like a short form are left alone.
    expect(speakable("Turn right onto Stadium Road")).toBe("Turn right onto Stadium Road");
  });
});
