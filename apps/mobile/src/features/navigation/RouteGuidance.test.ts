import { RouteError, type WalkingRouter } from "@/services/contracts/navigation.ts";
import type { PositionFix } from "@/services/contracts/device.ts";
import { distanceMeters, offset, type LatLng } from "@/services/navigation/geo.ts";
import type { WalkingRoute } from "@/services/navigation/route.ts";
import { RouteGuidance, type GuidanceDeps } from "./RouteGuidance.ts";
import { PracticeWalk, practiceStart } from "./practiceWalk.ts";

const START: LatLng = { latitude: 17.4, longitude: 78.45 };

/** Like Google: north to the corner, then turn right to the place. Any origin works. */
function lRoute(from: LatLng, to: LatLng): WalkingRoute {
  const corner = { latitude: to.latitude, longitude: from.longitude };
  return {
    distanceMeters: 300,
    durationSeconds: 240,
    warnings: [],
    steps: [
      { instruction: "Head north on Road No. 12", maneuver: "DEPART", distanceMeters: 200, path: [from, corner] },
      { instruction: "Turn right onto MG Road", maneuver: "TURN_RIGHT", distanceMeters: 100, path: [corner, to] },
    ],
  };
}
const DEST = { ...offset(offset(START, 0, 200), 90, 100), label: "Office" };

function setup(router: WalkingRouter, opts: { heading?: number; detour?: boolean } = {}) {
  const said: string[] = [];
  let tick: (() => void) | null = null;
  let clock = 0;
  const walk = new PracticeWalk(START, {
    detour: opts.detour ?? false,
    setInterval: (fn) => {
      tick = fn;
      return () => (tick = null);
    },
  });
  const deps: GuidanceDeps = {
    router,
    watchPosition: (onFix: (f: PositionFix) => void) => walk.watchPosition(onFix),
    watchHeading: async (on) => {
      if (opts.heading !== undefined) on(opts.heading);
      return () => {};
    },
    say: (text) => said.push(text),
    onRoute: (r) => walk.follow(r),
    now: () => clock,
    setTimer: () => () => {},
  };
  const guidance = new RouteGuidance(DEST, deps);
  const run = async (seconds: number) => {
    for (let i = 0; i < seconds && tick; i++) {
      clock += 1000;
      tick();
      await new Promise((r) => setImmediate(r));
    }
  };
  return { guidance, said, run };
}

const router = (impl?: WalkingRouter["getWalkingRoute"]): WalkingRouter & { calls: number } => {
  const r = {
    calls: 0,
    getWalkingRoute: async (o: LatLng, d: LatLng) => {
      r.calls += 1;
      return impl ? impl(o, d) : lRoute(o, d);
    },
  };
  return r;
};

describe("RouteGuidance (navigation step A)", () => {
  it("walks a route: start, the turn ahead, near, now, arrival", async () => {
    const r = router();
    const { guidance, said, run } = setup(r, { heading: 90 });
    await guidance.start();
    await new Promise((res) => setImmediate(res));
    await run(400);
    expect(said).toEqual([
      "Finding a walking route to Office.",
      "Route to Office: 300 metres, about 4 minutes. Head north on Road No. 12.",
      // Facing east; the route goes north.
      "With the phone pointing ahead, the route starts at your 9 o'clock.",
      "Continue 200 metres, then turn right onto MG Road.",
      expect.stringMatching(/^In (30|25) metres, turn right onto MG Road\.$/),
      "Now, turn right onto MG Road.",
      "You are near Office. GPS is only accurate to a few metres, so the entrance may be a few steps away.",
    ]);
    expect(guidance.state.phase).toBe("arrived");
    expect(r.calls).toBe(1);
  });

  it("re-routes when the walker wanders off", async () => {
    const r = router();
    const { guidance, said, run } = setup(r, { detour: true });
    await guidance.start();
    await run(500);
    expect(said).toContain("You seem to be off the route. Finding a new one.");
    expect(said.some((s) => s.startsWith("New route"))).toBe(true);
    expect(r.calls).toBe(2);
    expect(guidance.state.phase).toBe("arrived");
  });

  it("says plainly when directions aren't set up, and stops", async () => {
    const { guidance, said } = setup(
      router(async () => {
        throw new RouteError("not_configured", "no key");
      }),
    );
    await guidance.start();
    await new Promise((res) => setImmediate(res));
    expect(said).toEqual(["Finding a walking route to Office.", "Walking directions aren't set up yet. Obstacle alerts are still on."]);
    expect(guidance.state.phase).toBe("unavailable");
  });

  it("gives the status for Repeat", async () => {
    const { guidance, run } = setup(router());
    await guidance.start();
    await run(70); // about 100 m
    expect(guidance.status()).toMatch(/^200 metres to Office\. Next, turn right onto MG Road in 100 metres\.$/);
    guidance.stop();
    expect(guidance.state.phase).toBe("stopped");
  });
});

describe("practiceStart", () => {
  it("starts where you are, unless you are already at the place", () => {
    const far = offset(DEST, 180, 1000);
    expect(practiceStart(far, DEST)).toEqual(far);
    // Saved where you stand: start 400 m away so there is a route to walk.
    expect(distanceMeters(practiceStart(offset(DEST, 0, 5), DEST), DEST)).toBeCloseTo(400, 0);
  });
});

describe("waiting for an accurate first fix", () => {
  it("routes from a good fix, not the rough first one", async () => {
    const r = router();
    const calls: LatLng[] = [];
    const spy = { ...r, getWalkingRoute: async (o: LatLng, d: LatLng) => (calls.push(o), r.getWalkingRoute(o, d)) };
    let send: ((f: PositionFix) => void) | null = null;
    let clock = 0;
    const g = new RouteGuidance(DEST, {
      router: spy,
      watchPosition: async (on) => ((send = on), () => {}),
      say: () => {},
      now: () => clock,
      setTimer: () => () => {},
    });
    await g.start();
    const rough = { ...offset(START, 90, 300), accuracyMeters: 45 };
    await send!(rough); // rough Wi-Fi fix: wait for better
    expect(calls).toHaveLength(0);
    clock = 2000;
    await send!({ ...START, accuracyMeters: 8 });
    await new Promise((res) => setImmediate(res));
    expect(calls[0]).toMatchObject({ latitude: START.latitude, longitude: START.longitude });
  });

  it("uses the best fix after a few seconds if none is very accurate", async () => {
    const r = router();
    let send: ((f: PositionFix) => void) | null = null;
    let clock = 0;
    const g = new RouteGuidance(DEST, { router: r, watchPosition: async (on) => ((send = on), () => {}), say: () => {}, now: () => clock, setTimer: () => () => {} });
    await g.start();
    await send!({ ...START, accuracyMeters: 35 });
    expect(r.calls).toBe(0);
    clock = 9000;
    await send!({ ...START, accuracyMeters: 40 });
    await new Promise((res) => setImmediate(res));
    expect(r.calls).toBe(1);
  });
});
