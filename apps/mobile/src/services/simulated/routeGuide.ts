import type { RouteGuide, RouteSummary } from "@/services/contracts/simulated.ts";
import type { SavedPlaceRecord } from "@/services/contracts/backend.ts";

// Matches the prototype's PLACES walk times exactly for the seeded places
// (Home 14, Office 8, Metro 12, Third Wave 5 min); Clinic has no walk time
// in the design (it shows "Dr Rao · Wednesdays" instead — see
// PlacesRepository's `note` field, which screens prefer over this ETA).
const KNOWN_ETA_MINUTES: Record<string, number> = { home: 14, office: 8, metro: 12, coffee: 5 };

/** M12: simulated routing. Walk time is computed fresh on every call and
 * never persisted (D10) — for an unrecognized place id, a small
 * deterministic hash of the id stands in for "however far it actually is",
 * so the same place always reports the same ETA within a session without
 * needing a real routing provider. */
export class SimulatedRouteGuide implements RouteGuide {
  getRouteSummary(place: SavedPlaceRecord): RouteSummary {
    const minutes = KNOWN_ETA_MINUTES[place.id] ?? 3 + (hashString(place.id) % 20);
    return { addressLabel: place.addressText, etaLabel: `${minutes} min walk` };
  }
}

function hashString(s: string): number {
  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  return hash;
}
