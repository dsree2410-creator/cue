// A practice walk (navigation step A): stands in for GPS, walking along the
// real route at walking pace, so directions can be heard indoors. Once,
// part-way along, it wanders off the route to show re-routing.
import type { PositionFix } from "@/services/contracts/device.ts";
import { bearingDegrees, distanceMeters, moveTowards, offset, type LatLng } from "@/services/navigation/geo.ts";
import type { WalkingRoute } from "@/services/navigation/route.ts";

export const PRACTICE = {
  speedMetersPerSecond: 1.4,
  tickMs: 1000,
  /** Wander off this far into the first route (share of its length)… */
  detourAt: 0.4,
  /** …for this far, sideways. */
  detourMeters: 40,
  /** Starting closer than this to the place (it was saved where you stand)… */
  minStartMeters: 150,
  /** …the practice walk starts this far away instead, so there is a route to walk. */
  awayMeters: 400,
} as const;

/**
 * Where a practice walk starts: where you are, unless that is already at
 * the place — then 400 m south-west of it (Google finds the nearest street).
 */
export function practiceStart(here: LatLng, destination: LatLng): LatLng {
  return distanceMeters(here, destination) < PRACTICE.minStartMeters ? offset(destination, 225, PRACTICE.awayMeters) : here;
}

export class PracticeWalk {
  private position: LatLng;
  private path: LatLng[] = [];
  private nextIndex = 1;
  private walked = 0;
  private routeLength = 0;
  private detour: "pending" | "walking" | "done";
  private detourLeft = 0;
  private detourBearing = 0;

  constructor(
    start: LatLng,
    private readonly opts: { detour?: boolean; setInterval?: (fn: () => void, ms: number) => () => void } = {},
  ) {
    this.position = { ...start };
    this.detour = opts.detour === false ? "done" : "pending";
  }

  /** Same shape as LocationProvider.watchPosition. */
  async watchPosition(onFix: (fix: PositionFix) => void): Promise<() => void> {
    const every =
      this.opts.setInterval ??
      ((fn, ms) => {
        const id = setInterval(fn, ms);
        return () => clearInterval(id);
      });
    onFix(this.fix());
    return every(() => onFix(this.step()), PRACTICE.tickMs);
  }

  /** Walk the new route from where the walker is now. */
  follow(route: WalkingRoute): void {
    this.path = route.steps.flatMap((s, i) => (i === 0 ? s.path : s.path.slice(1)));
    this.nextIndex = 1;
    this.walked = 0;
    this.routeLength = route.distanceMeters;
    if (this.detour === "walking") this.detour = "done";
  }

  private fix(): PositionFix {
    return { ...this.position, accuracyMeters: 5 };
  }

  private step(): PositionFix {
    let budget = (PRACTICE.speedMetersPerSecond * PRACTICE.tickMs) / 1000;
    if (this.detour === "walking") {
      const d = Math.min(budget, this.detourLeft);
      this.position = offset(this.position, this.detourBearing, d);
      this.detourLeft -= d;
      return this.fix();
    }
    while (budget > 0 && this.nextIndex < this.path.length) {
      const target = this.path[this.nextIndex]!;
      if (this.detour === "pending" && this.routeLength > 0 && this.walked >= this.routeLength * PRACTICE.detourAt) {
        this.detour = "walking";
        this.detourLeft = PRACTICE.detourMeters;
        this.detourBearing = (bearingDegrees(this.position, target) + 90) % 360;
        return this.fix();
      }
      const left = distanceMeters(this.position, target);
      if (left <= budget) {
        this.position = { ...target };
        this.walked += left;
        budget -= left;
        this.nextIndex += 1;
      } else {
        this.position = moveTowards(this.position, target, budget);
        this.walked += budget;
        budget = 0;
      }
    }
    return this.fix();
  }
}
