// Follows the walker along a route (Step A). Pure: give it GPS fixes, it
// says what to announce. Unit-tested with simulated walks.
//
// The route is a chain of steps; the turn into step k+1 happens at the
// end of step k. Each upcoming turn is announced up to three times:
// "Continue 200 metres, then turn left" when the walk towards it begins,
// "In 30 metres, turn left" and "Now, turn left" — each once, skipping any
// already passed.
import { distanceMeters, projectOnSegment, type LatLng } from "./geo.ts";
import type { WalkingRoute } from "./route.ts";

export interface Fix extends LatLng {
  /** Horizontal accuracy in metres (68% radius), when the phone reports it. */
  accuracyMeters?: number | null;
}

export const TRACKING = {
  /** Announce "In N metres, …" within this distance of the turn (about 30 seconds of walking). */
  nearMeters: 40,
  /** Announce "Now, …" within this distance (GPS lags a few metres behind a walker). */
  nowMeters: 10,
  /** From this distance until the turn is passed, routine obstacle descriptions wait (see turnImminent). */
  turnWindowMeters: 50,
  /** Only announce "Continue N metres, then …" when the turn is further than this.
   * 2026-11-23: 60 → 100, so directions leave more room for obstacle alerts (user's choice). */
  continueAboveMeters: 100,
  /** Within this distance of the destination counts as arrived. */
  arriveMeters: 12,
  /** Further than this from the route (or the fix's own accuracy, if worse)… */
  offRouteMeters: 25,
  /** …for this many fixes in a row is off route. */
  offRouteFixes: 3,
  /** Fixes less accurate than this are ignored (but reported as weak GPS). */
  maxAccuracyMeters: 50,
  /** Arrival is only announced from a fix at least this accurate. */
  arriveAccuracyMeters: 25,
  /** Progress this far back from the furthest point reached means walking the wrong way. */
  wrongWayMeters: 30,
} as const;

export type TrackEvent =
  | { kind: "continue"; meters: number; instruction: string }
  | { kind: "near"; meters: number; instruction: string }
  | { kind: "now"; instruction: string }
  | { kind: "offRoute" }
  | { kind: "wrongWay" }
  | { kind: "backOnRoute" }
  | { kind: "arrived" }
  | { kind: "weakGps" };

interface Segment {
  a: LatLng;
  b: LatLng;
  /** Distance along the route at a. */
  start: number;
  length: number;
}

export class RouteTracker {
  private readonly segments: Segment[] = [];
  /** Distance along the route where each step ends (= where turn k+1 is). */
  private readonly stepEnds: number[] = [];
  readonly totalMeters: number;
  private along = 0;
  private offCount = 0;
  private off = false;
  private arrived = false;
  private weakReported = false;
  private furthest = 0;
  private wrongWaySaid = false;
  /** Per upcoming turn (index of the step it leads into): stages already said. */
  private readonly said = new Map<number, Set<"continue" | "near" | "now">>();

  constructor(readonly route: WalkingRoute) {
    let total = 0;
    for (const step of route.steps) {
      for (let i = 0; i + 1 < step.path.length; i++) {
        const a = step.path[i]!;
        const b = step.path[i + 1]!;
        const length = distanceMeters(a, b);
        if (length === 0) continue;
        this.segments.push({ a, b, start: total, length });
        total += length;
      }
      this.stepEnds.push(total);
    }
    this.totalMeters = total;
  }

  get destination(): LatLng {
    const last = this.route.steps[this.route.steps.length - 1]!.path;
    return last[last.length - 1]!;
  }

  /** Metres walked along the route so far (by the latest good fix). */
  get progressMeters(): number {
    return this.along;
  }

  get remainingMeters(): number {
    return Math.max(0, this.totalMeters - this.along);
  }

  get isOffRoute(): boolean {
    return this.off;
  }

  /** A turn is close (or being made): routine speech should wait so it isn't missed. */
  turnImminent(): boolean {
    const t = this.nextTurn();
    return !this.arrived && !this.off && t !== null && t.meters <= TRACKING.turnWindowMeters;
  }

  /** Mark a stage of a turn as already said (the start announcement includes the first turn). */
  markSaid(index: number, stage: "continue" | "near" | "now"): void {
    const said = this.said.get(index) ?? new Set();
    said.add(stage);
    this.said.set(index, said);
  }

  /** The next turn: its instruction and distance, or null if only the destination is left. */
  nextTurn(): { instruction: string; meters: number; index: number } | null {
    for (let k = 0; k + 1 < this.route.steps.length; k++) {
      const at = this.stepEnds[k]!;
      if (at > this.along + 2) return { instruction: this.route.steps[k + 1]!.instruction, meters: at - this.along, index: k + 1 };
    }
    return null;
  }

  update(fix: Fix): TrackEvent[] {
    if (this.arrived || !this.segments.length) return [];
    if (fix.accuracyMeters != null && fix.accuracyMeters > TRACKING.maxAccuracyMeters) {
      if (this.weakReported) return [];
      this.weakReported = true;
      return [{ kind: "weakGps" }];
    }
    this.weakReported = false;
    const events: TrackEvent[] = [];

    // Nearest point on the route, preferring not to move backwards: where a
    // route doubles back along the same street, the earlier leg is just as
    // close, and walking on means the later one.
    let best = { distance: Infinity, along: this.along, score: Infinity };
    for (const s of this.segments) {
      const p = projectOnSegment(fix, s.a, s.b);
      const along = s.start + p.along;
      const score = p.distance + 0.5 * Math.max(0, this.along - along);
      if (score < best.score) best = { distance: p.distance, along, score };
    }

    const limit = Math.max(TRACKING.offRouteMeters, fix.accuracyMeters ?? 0);
    if (best.distance > limit) {
      this.offCount += 1;
      if (!this.off && this.offCount >= TRACKING.offRouteFixes) {
        this.off = true;
        events.push({ kind: "offRoute" });
      }
      return events;
    }
    this.offCount = 0;
    if (this.off) {
      this.off = false;
      events.push({ kind: "backOnRoute" });
    }
    this.along = best.along;

    // Walking back along the route (GPS jitter is a few metres; this is tens).
    this.furthest = Math.max(this.furthest, this.along);
    if (this.furthest - this.along >= TRACKING.wrongWayMeters) {
      if (!this.wrongWaySaid) {
        this.wrongWaySaid = true;
        events.push({ kind: "wrongWay" });
      }
    } else if (this.furthest - this.along < 10) {
      this.wrongWaySaid = false;
    }

    // Arrived: at the end of the route, or beside the destination once near
    // the end (a route can pass close to it earlier, across a wall or road).
    const besideDestination = distanceMeters(fix, this.destination) <= TRACKING.arriveMeters && this.remainingMeters <= 50;
    const accurate = fix.accuracyMeters == null || fix.accuracyMeters <= TRACKING.arriveAccuracyMeters;
    if (accurate && (this.remainingMeters <= TRACKING.arriveMeters || besideDestination)) {
      this.arrived = true;
      events.push({ kind: "arrived" });
      return events;
    }

    const turn = this.nextTurn();
    if (turn) {
      const said = this.said.get(turn.index) ?? new Set();
      this.said.set(turn.index, said);
      if (turn.meters <= TRACKING.nowMeters) {
        if (!said.has("now")) events.push({ kind: "now", instruction: turn.instruction });
        said.add("now").add("near").add("continue");
      } else if (turn.meters <= TRACKING.nearMeters) {
        if (!said.has("near")) events.push({ kind: "near", meters: turn.meters, instruction: turn.instruction });
        said.add("near").add("continue");
      } else if (!said.has("continue")) {
        said.add("continue");
        if (turn.meters > TRACKING.continueAboveMeters) events.push({ kind: "continue", meters: turn.meters, instruction: turn.instruction });
      }
    }
    return events;
  }
}
