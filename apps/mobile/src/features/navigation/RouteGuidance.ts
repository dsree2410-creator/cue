// Turn-by-turn walking directions (navigation step A). Takes live GPS
// fixes, gets a route from the routing service, and says each turn as it
// comes up; re-routes when the walker goes off the route. No React here,
// so it is tested directly with simulated walks.
import { RouteError, type WalkingRouter } from "@/services/contracts/navigation.ts";
import type { PositionFix } from "@/services/contracts/device.ts";
import { bearingDegrees, clockPosition, distanceMeters, type LatLng } from "@/services/navigation/geo.ts";
import type { WalkingRoute } from "@/services/navigation/route.ts";
import { RouteTracker, TRACKING } from "@/services/navigation/routeTracker.ts";
import { eventSentence, firstDirection, lowerFirst, routeCopy, speakableAddress, spokenDistance, withCaution } from "@/services/navigation/routeSpeech.ts";

export type GuidancePhase = "locating" | "routing" | "guiding" | "rerouting" | "arrived" | "unavailable" | "stopped";

export interface GuidanceState {
  phase: GuidancePhase;
  remainingMeters: number | null;
  /** Walking time left, scaled from the route's own estimate. */
  remainingSeconds: number | null;
}

export interface GuidanceDeps {
  router: WalkingRouter;
  watchPosition(onFix: (fix: PositionFix) => void): Promise<() => void>;
  watchHeading?(onHeading: (degrees: number) => void): Promise<() => void>;
  /** "turn" is a direction the walker must act on; "info" anything else. */
  say(text: string, kind: "turn" | "info"): void;
  onChange?(state: GuidanceState): void;
  /** Told every new route (practice walks follow it). */
  onRoute?(route: WalkingRoute): void;
  now?(): number;
  setTimer?(fn: () => void, ms: number): () => void;
}

export interface Destination extends LatLng {
  label: string;
  /** Said at the start when it is a real address (not coordinates). */
  address?: string;
}

/** Wait this long for a first GPS fix before giving up. */
export const FIRST_FIX_TIMEOUT_MS = 20000;
/**
 * The route starts from where you are, so it waits (up to SETTLE_MS) for a
 * fix this accurate: the phone's first fixes are often rough (Wi-Fi, cell
 * tower), which started routes from the wrong street.
 */
export const GOOD_FIX_METERS = 20;
export const SETTLE_MS = 8000;
/** At most one re-route this often… */
export const REROUTE_COOLDOWN_MS = 20000;
/** …and this many per walk (each one is a paid request to Google). */
export const MAX_REROUTES = 10;

export class RouteGuidance {
  private tracker: RouteTracker | null = null;
  private phase: GuidancePhase = "locating";
  private stops: (() => void)[] = [];
  private heading: number | null = null;
  private lastFix: PositionFix | null = null;
  /** The most accurate fix while locating. */
  private bestFix: PositionFix | null = null;
  private startedAt = 0;
  private lastReroute = -Infinity;
  private reroutes = 0;
  private busy = false;
  private readonly now: () => number;

  constructor(
    private readonly destination: Destination,
    private readonly deps: GuidanceDeps,
  ) {
    this.now = deps.now ?? Date.now;
  }

  get state(): GuidanceState {
    const t = this.tracker;
    const remaining = t && (this.phase === "guiding" || this.phase === "rerouting") ? t.remainingMeters : null;
    return {
      phase: this.phase,
      remainingMeters: remaining,
      remainingSeconds: remaining !== null && t && t.totalMeters > 0 ? (t.route.durationSeconds * remaining) / t.totalMeters : null,
    };
  }

  /** A turn is close: routine obstacle descriptions should wait so it isn't missed. */
  turnImminent(): boolean {
    return (this.phase === "guiding" || this.phase === "rerouting") && (this.tracker?.turnImminent() ?? false);
  }

  /** The next turn said fresh (current distance) — to repeat a direction an obstacle alert cut off or
   * delayed. "Continue …, then …" while the turn is still far. Null with no route or no turn ahead. */
  turnReminder(): string | null {
    if (this.phase !== "guiding" && this.phase !== "rerouting") return null;
    const t = this.tracker?.nextTurn();
    if (!t) return null;
    const instruction = lowerFirst(withCaution(t.instruction));
    if (!this.turnImminent()) return `Continue ${spokenDistance(t.meters)}, then ${instruction}.`;
    return t.meters <= TRACKING.nowMeters ? `Now, ${instruction}.` : `In ${spokenDistance(t.meters)}, ${instruction}.`;
  }

  /** Where things stand, for Repeat; null when there is no route. */
  status(): string | null {
    if (this.phase === "locating" || this.phase === "routing") return routeCopy.findingRoute(this.destination.label);
    if (!this.tracker || (this.phase !== "guiding" && this.phase !== "rerouting")) return null;
    return routeCopy.status(this.destination.label, this.tracker.remainingMeters, this.tracker.nextTurn());
  }

  async start(): Promise<void> {
    this.setPhase("locating");
    this.startedAt = this.now();
    this.deps.say(routeCopy.findingRoute(this.destination.label), "info");
    // The compass first, so it has a reading by the time the route arrives.
    if (this.deps.watchHeading) {
      try {
        this.stops.push(await this.deps.watchHeading((h) => (this.heading = h)));
      } catch {
        // No compass: directions still work, just without the starting clock position.
      }
    }
    try {
      this.stops.push(await this.deps.watchPosition((fix) => void this.onFix(fix)));
    } catch {
      this.fail(routeCopy.noLocation);
      return;
    }
    const timer = this.deps.setTimer ?? ((fn, ms) => {
      const id = setTimeout(fn, ms);
      return () => clearTimeout(id);
    });
    this.stops.push(
      timer(() => {
        if (this.phase === "locating" && this.usable(this.bestFix)) void this.firstRoute(this.bestFix!);
      }, SETTLE_MS),
      timer(() => {
        if (this.phase !== "locating") return;
        if (this.bestFix) void this.firstRoute(this.bestFix); // only inaccurate fixes came: use the best
        else this.fail(routeCopy.noLocation);
      }, FIRST_FIX_TIMEOUT_MS),
    );
  }

  stop(): void {
    if (this.phase !== "arrived" && this.phase !== "unavailable") this.setPhase("stopped");
    this.stops.splice(0).forEach((s) => s());
  }

  private get active(): boolean {
    return this.phase !== "stopped" && this.phase !== "arrived" && this.phase !== "unavailable";
  }

  private async onFix(fix: PositionFix): Promise<void> {
    if (!this.active) return;
    this.lastFix = fix;
    if (this.phase === "locating") {
      if (!this.bestFix || accuracy(fix) <= accuracy(this.bestFix)) this.bestFix = fix;
      const settled = this.now() - this.startedAt >= SETTLE_MS;
      if (accuracy(fix) <= GOOD_FIX_METERS || (settled && this.usable(this.bestFix))) await this.firstRoute(this.bestFix);
      return;
    }
    if (!this.tracker || this.busy) return;

    for (const e of this.tracker.update(fix)) {
      if (e.kind === "arrived") {
        this.deps.say(routeCopy.arrived(this.destination.label), "turn");
        this.setPhase("arrived");
        this.stop();
        return;
      }
      if (e.kind === "offRoute") this.deps.say(routeCopy.offRoute, "turn");
      const sentence = eventSentence(e);
      if (sentence) this.deps.say(sentence, e.kind === "now" || e.kind === "near" || e.kind === "continue" || e.kind === "wrongWay" ? "turn" : "info");
    }
    if (this.tracker.isOffRoute) await this.reroute(fix);
    this.emit();
  }

  private async firstRoute(fix: PositionFix): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.setPhase("routing");
    try {
      const route = await this.deps.router.getWalkingRoute(fix, this.destination);
      if (!this.active) return;
      this.useRoute(route);
      this.setPhase("guiding");
      // Name and address, then the route service's own time, distance and first turn.
      this.deps.say(
        routeCopy.start(
          this.destination.label,
          speakableAddress(this.destination.address),
          route.distanceMeters,
          route.durationSeconds,
          firstDirection(route.steps, this.destination.label),
        ),
        "turn",
      );
      const facing = this.facing(route);
      if (facing) this.deps.say(facing, "info");
    } catch (err) {
      if (!this.active) return;
      this.fail(failureSentence(err, this.destination.label));
      return;
    } finally {
      this.busy = false;
    }
    await this.onFix(fix);
  }

  private async reroute(fix: PositionFix): Promise<void> {
    const t = this.now();
    if (this.busy || this.reroutes >= MAX_REROUTES || t - this.lastReroute < REROUTE_COOLDOWN_MS) return;
    this.busy = true;
    this.lastReroute = t;
    this.reroutes += 1;
    this.setPhase("rerouting");
    try {
      const route = await this.deps.router.getWalkingRoute(fix, this.destination);
      if (!this.active) return;
      this.useRoute(route);
      this.deps.say(routeCopy.rerouted(route.distanceMeters, firstDirection(route.steps, this.destination.label)), "turn");
    } catch {
      if (!this.active) return;
      this.deps.say(routeCopy.rerouteFailed, "turn");
    } finally {
      this.busy = false;
      if (this.active) this.setPhase("guiding");
    }
  }

  private usable(fix: PositionFix | null): boolean {
    return fix !== null && accuracy(fix) <= TRACKING.maxAccuracyMeters;
  }

  private useRoute(route: WalkingRoute): void {
    if (!route.steps.length) throw new RouteError("no_route", "Route has no steps");
    this.tracker = new RouteTracker(route);
    // The start (or new-route) announcement already says the first turn.
    if (route.steps.length > 1) this.tracker.markSaid(1, "continue");
    this.deps.onRoute?.(route);
  }

  /** "The route starts at your 2 o'clock", from the compass, when the phone has one. */
  private facing(route: WalkingRoute): string | null {
    if (this.heading === null) return null;
    const path = route.steps[0]!.path;
    const from = path[0]!;
    const to = path.find((p) => distanceMeters(from, p) >= 10) ?? path[path.length - 1]!;
    if (distanceMeters(from, to) < 3) return null;
    return routeCopy.startFacing(clockPosition(bearingDegrees(from, to), this.heading));
  }

  private fail(sentence: string): void {
    this.deps.say(sentence, "info");
    this.setPhase("unavailable");
    this.stop();
  }

  private setPhase(phase: GuidancePhase): void {
    this.phase = phase;
    this.emit();
  }

  private emit(): void {
    this.deps.onChange?.(this.state);
  }
}

/** A fix without a reported accuracy is taken as good (practice walks, some phones). */
const accuracy = (fix: PositionFix) => fix.accuracyMeters ?? 0;

function failureSentence(err: unknown, place: string): string {
  if (err instanceof RouteError) {
    if (err.code === "not_configured") return routeCopy.notConfigured;
    if (err.code === "no_route") return routeCopy.noRoute(place);
    if (err.code === "too_far") return routeCopy.tooFar(place);
  }
  return routeCopy.unavailable;
}
