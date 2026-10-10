// A walking route as Cue uses it (Step A), and the conversion from what
// the walking-route Edge Function returns (Google Routes API, trimmed).
import { decodePolyline, distanceMeters, type LatLng } from "./geo.ts";

export interface RouteStep {
  /** Google's own instruction, e.g. "Turn left onto MG Road". */
  instruction: string;
  /** Google's maneuver code, e.g. "TURN_LEFT"; "" when none. */
  maneuver: string;
  distanceMeters: number;
  path: LatLng[];
}

export interface WalkingRoute {
  distanceMeters: number;
  durationSeconds: number;
  steps: RouteStep[];
  /** Google's warnings, e.g. "Walking directions are in beta…". */
  warnings: string[];
}

/** The Edge Function's response body. */
export interface WalkingRouteResponse {
  distanceMeters: number;
  durationSeconds: number;
  polyline: string;
  warnings?: string[];
  steps: { instruction: string; maneuver: string; distanceMeters: number; polyline: string; start: LatLng; end: LatLng }[];
}

export function toWalkingRoute(r: WalkingRouteResponse): WalkingRoute {
  const steps = r.steps
    .map((s) => {
      const decoded = decodePolyline(s.polyline);
      const path = decoded.length >= 2 ? decoded : [s.start, s.end];
      return { instruction: tidyInstruction(s.instruction), maneuver: s.maneuver ?? "", distanceMeters: s.distanceMeters, path };
    })
    .filter((s) => s.path.length >= 2);
  if (!steps.length) {
    // No step detail: one step along the whole route.
    const path = decodePolyline(r.polyline);
    if (path.length >= 2) steps.push({ instruction: "Walk along the route", maneuver: "", distanceMeters: r.distanceMeters, path });
  }
  return { distanceMeters: r.distanceMeters, durationSeconds: r.durationSeconds, steps, warnings: r.warnings ?? [] };
}

/** Google's instructions can span lines ("Turn left\nRestricted usage road"); keep the first, no full stop, said in full. */
function tidyInstruction(text: string): string {
  const first = (text ?? "").split("\n")[0]!.trim().replace(/[.\s]+$/, "");
  return first ? speakable(first) : "Continue";
}

/**
 * Short forms in Indian street names, said in full: a voice reads "Rd" as
 * "R D". Only whole words, with or without a full stop.
 */
const SHORT_FORMS: Record<string, string> = {
  Rd: "Road",
  St: "Street",
  Sch: "School",
  Schl: "School",
  Hosp: "Hospital",
  Ave: "Avenue",
  Ln: "Lane",
  Mkt: "Market",
  Jn: "Junction",
  Jct: "Junction",
  Clg: "College",
  Govt: "Government",
  Apts: "Apartments",
  Opp: "Opposite",
  Nr: "Near",
  Hwy: "Highway",
  Blvd: "Boulevard",
  Extn: "Extension",
  Colny: "Colony",
};

export function speakable(text: string): string {
  return text
    .replace(/\b([A-Z][a-z]{1,4})\b\.?/g, (match, word: string) => SHORT_FORMS[word] ?? match)
    .replace(/\s*\/\s*/g, " or ")
    .replace(/\s{2,}/g, " ");
}

/** A one-step straight route, for when there is no routing service (mock backend in development). */
export function straightLineRoute(from: LatLng, to: LatLng): WalkingRoute {
  const d = distanceMeters(from, to);
  return {
    distanceMeters: Math.round(d),
    durationSeconds: Math.round(d / 1.3),
    steps: [{ instruction: "Head towards your destination", maneuver: "", distanceMeters: Math.round(d), path: [from, to] }],
    warnings: [],
  };
}
