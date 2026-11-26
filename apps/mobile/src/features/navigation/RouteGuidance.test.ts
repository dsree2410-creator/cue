import { RouteError, type WalkingRouter } from "@/services/contracts/navigation.ts";
import type { PositionFix } from "@/services/contracts/device.ts";
import { bearingDegrees, distanceMeters, moveTowards, offset, type LatLng } from "@/services/navigation/geo.ts";
import type { WalkingRoute } from "@/services/navigation/route.ts";
import { RouteGuidance, type GuidanceDeps } from "./RouteGuidance.ts";

/**
 * Test-only GPS: walks the route Cue was given at 1.4 m/s, one fix a
 * second, and (optionally) once wanders 40 m off it part-way to test
 * re-routing. A test fixture, not part of the app.
 */
class WalkerFixture {
  private position: LatLng;
  private path: LatLng[] = [];
  private next = 1;
  private walked = 0;
  private length = 0;
  private detour: "pending" | "walking" | "done";
  private detourLeft = 40;
  private detourBearing = 0;
  tick: (() => void) | null = null;

  constructor(start: LatLng, detour: boolean) {
    this.position = { ...start };
    this.detour = detour ? "pending" : "done";
  }

  async watchPosition(onFix: (fix: PositionFix) => void): Promise<() => void> {
    onFix({ ...this.position, accuracyMeters: 5 });
    this.tick = () => onFix(this.step());
    return () => (this.tick = null);
  }

  follow(route: WalkingRoute): void {
    this.path = route.steps.flatMap((s, i) => (i === 0 ? s.path : s.path.slice(1)));
    this.next = 1;
    this.walked = 0;
    this.length = route.distanceMeters;
    if (this.detour === "walking") this.detour = "done";
  }

  private step(): PositionFix {
    let budget = 1.4;
    if (this.detour === "walking") {
      const d = Math.min(budget, this.detourLeft);
      this.position = offset(this.position, this.detourBearing, d);
      this.detourLeft -= d;
      return { ...this.position, accuracyMeters: 5 };
    }
    while (budget > 0 && this.next < this.path.length) {
      const target = this.path[this.next]!;
      if (this.detour === "pending" && this.walked >= this.length * 0.4) {
        this.detour = "walking";
        this.detourBearing = (bearingDegrees(this.position, target) + 90) % 360;
        break;
      }
      const left = distanceMeters(this.position, target);
      if (left <= budget) {
        this.position = { ...target };
        this.walked += left;
        budget -= left;
        this.next += 1;
      } else {
        this.position = moveTowards(this.position, target, budget);
        this.walked += budget;
        budget = 0;
      }
    }
    return { ...this.position, accuracyMeters: 5 };
  }
}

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
const DEST = { ...offset(offset(START, 0, 200), 90, 100), label: "Office", address: "Banjara Hills" };

function setup(router: WalkingRouter, opts: { heading?: number; detour?: boolean } = {}) {
  const said: string[] = [];
  let clock = 0;
  const walk = new WalkerFixture(START, opts.detour ?? false);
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
    for (let i = 0; i < seconds && walk.tick; i++) {
      clock += 1000;
      walk.tick();
      await new Promise<void>((r) => setImmediate(r));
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
  it("walks a route: name, address, time, distance and first turn; then near, now, arrival", async () => {
    const r = router();
    const { guidance, said, run } = setup(r, { heading: 90 });
    await guidance.start();
    await new Promise<void>((res) => setImmediate(res));
    await run(400);
    expect(said).toEqual([
      "Finding a walking route to Office.",
      // All from the route service's own figures and steps.
      "You're navigating to Office, Banjara Hills. It's about 4 minutes away, about 300 metres on foot. Head north on Road No. 12 for 200 metres, then turn right onto MG Road.",
      // Facing east; the route goes north.
      "With the phone pointing ahead, the route starts at your 9 o'clock.",
      // (No separate "Continue 200 metres…": the start already said it.)
      expect.stringMatching(/^In (40|35) metres, turn right onto MG Road\.$/),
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
    await new Promise<void>((res) => setImmediate(res));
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
    await new Promise<void>((res) => setImmediate(res));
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
    await new Promise<void>((res) => setImmediate(res));
    expect(r.calls).toBe(1);
  });
});
