// What Cue says while walking a route (Step A). Pure.
//
// Distances on the street are spoken in metres (signs, maps and people in
// India give street distances in metres); obstacle alerts stay in feet.
import type { TrackEvent } from "./routeTracker.ts";

/** Rounded the way people say distances: 5 m steps up close, then 10, 50, and kilometres. */
export function spokenDistance(meters: number): string {
  const m = Math.max(0, meters);
  if (m >= 1000) {
    const km = Math.round(m / 100) / 10;
    return `${km} ${km === 1 ? "kilometre" : "kilometres"}`;
  }
  const step = m < 20 ? 5 : m < 100 ? 10 : 50;
  const r = Math.max(step, Math.round(m / step) * step);
  return `${r} metres`;
}

export function spokenMinutes(seconds: number): string {
  const min = Math.max(1, Math.round(seconds / 60));
  return `${min} ${min === 1 ? "minute" : "minutes"}`;
}

export const lowerFirst = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s);

/**
 * A crossing on the map says nothing about traffic or signals: Cue never
 * implies it is safe, and reminds the user to check.
 */
const CROSSING = /\bcross (the|at|over)\b|\bcrosswalk\b|\b(pedestrian|zebra) crossing\b/i;

export function withCaution(instruction: string): string {
  // An actual crossing ("Cross the road", "Take the crosswalk") — not a street named "5th Cross" or "30th Cross Road".
  return CROSSING.test(instruction) ? `${instruction}. Check for traffic before crossing` : instruction;
}

/** An address worth saying: not coordinates ("17.3712, 78.5443"), which older saved places have. */
export function speakableAddress(address: string | undefined | null): string | null {
  const a = (address ?? "").trim();
  if (!a || /^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/.test(a)) return null;
  return a;
}

/** "Head north on Road No. 12 for 100 metres, then turn left onto MG Road." From the route's own steps. */
export function firstDirection(steps: { instruction: string; distanceMeters: number }[], place: string): string {
  const first = steps[0];
  if (!first) return "";
  const second = steps[1];
  if (!second) return `${withCaution(first.instruction)}. ${place} is about ${spokenDistance(first.distanceMeters)} ahead.`;
  return `${withCaution(first.instruction)} for ${spokenDistance(first.distanceMeters)}, then ${lowerFirst(withCaution(second.instruction))}.`;
}

/** "your 3 o'clock" → plain words for the ends of the clock. */
export function clockWords(hour: number): string {
  if (hour === 12) return "straight ahead";
  if (hour === 6) return "behind you";
  return `at your ${hour} o'clock`;
}

export const routeCopy = {
  findingLocation: "Finding your location.",
  findingRoute: (place: string) => `Finding a walking route to ${place}.`,
  /** "You're navigating to Apollo Pharmacy, Banjara Hills. It's about 14 minutes away, about 900 metres. Head north…" — all from the route. */
  start: (place: string, address: string | null, meters: number, seconds: number, first: string) =>
    `You're navigating to ${place}${address ? `, ${address}` : ""}. It's about ${spokenMinutes(seconds)} away, about ${spokenDistance(meters)} on foot. ${first}`,
  startFacing: (hour: number) => `With the phone pointing ahead, the route starts ${clockWords(hour)}.`,
  offRoute: "You seem to be off the route. Finding a new one.",
  rerouted: (meters: number, first: string) => `New route, ${spokenDistance(meters)}. ${first}`,
  wrongWay: "You may be walking the wrong way. Stop and check your direction.",
  backOnRoute: "Back on the route.",
  rerouteFailed: "Couldn't find a new route. Stop somewhere safe and ask for help if you need it.",
  arrived: (place: string) => `You are near ${place}. GPS is only accurate to a few metres, so the entrance may be a few steps away.`,
  weakGps: "GPS signal is weak here. Directions may be late.",
  noLocation: "Couldn't find your location. Directions are off; obstacle alerts are still on.",
  locationDenied: "Location permission is off, so there are no directions. Obstacle alerts are still on.",
  unavailable: "Walking directions aren't available right now. Obstacle alerts are still on.",
  notConfigured: "Walking directions aren't set up yet. Obstacle alerts are still on.",
  noRoute: (place: string) => `Couldn't find a walking route to ${place}. Obstacle alerts are still on.`,
  tooFar: (place: string) => `${place} is too far to walk. Obstacle alerts are still on.`,
  status: (place: string, remaining: number, next: { instruction: string; meters: number } | null) =>
    next
      ? `${spokenDistance(remaining)} to ${place}. Next, ${lowerFirst(next.instruction)} in ${spokenDistance(next.meters)}.`
      : `${spokenDistance(remaining)} to ${place}. Continue to the destination.`,
};

/** The sentence for a tracker event, or null for events the caller handles itself. */
export function eventSentence(e: TrackEvent): string | null {
  switch (e.kind) {
    case "continue":
      return `Continue ${spokenDistance(e.meters)}, then ${lowerFirst(withCaution(e.instruction))}.`;
    case "near":
      return `In ${spokenDistance(e.meters)}, ${lowerFirst(withCaution(e.instruction))}.`;
    case "now":
      return `Now, ${lowerFirst(withCaution(e.instruction))}.`;
    case "wrongWay":
      return routeCopy.wrongWay;
    case "weakGps":
      return routeCopy.weakGps;
    case "backOnRoute":
      return routeCopy.backOnRoute;
    case "offRoute":
    case "arrived":
      return null;
  }
}
