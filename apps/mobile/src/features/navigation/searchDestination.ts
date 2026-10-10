// Step C: a destination found by search isn't a saved place, so it has no
// row in the database. Guiding (and SOS returning to Guiding) find it here
// by its "search:" id for as long as Cue is open.
import type { SavedPlaceRecord } from "@/services/contracts/backend.ts";
import type { PlaceResult } from "@/services/contracts/navigation.ts";

const PREFIX = "search:";
let current: SavedPlaceRecord | null = null;

/** Remember a search result as the destination; returns the id to guide to. */
export function setSearchDestination(place: PlaceResult): string {
  current = {
    id: `${PREFIX}${place.id}`,
    label: place.name,
    icon: "map-pin",
    addressText: place.address,
    latitude: place.latitude,
    longitude: place.longitude,
    sortOrder: 0,
  };
  return current.id;
}

/** A saved place by id, or the searched destination. */
export function findDestination(saved: SavedPlaceRecord[], id: string | undefined): SavedPlaceRecord | null {
  if (!id) return null;
  if (id.startsWith(PREFIX)) return current?.id === id ? current : null;
  return saved.find((p) => p.id === id) ?? null;
}
