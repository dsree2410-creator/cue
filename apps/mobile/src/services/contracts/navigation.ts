// Navigation step A: walking routes from a routing service.
import type { LatLng } from "@/services/navigation/geo.ts";
import type { WalkingRoute } from "@/services/navigation/route.ts";

export type RouteErrorCode = "not_configured" | "no_route" | "too_far" | "unavailable";

export class RouteError extends Error {
  constructor(
    readonly code: RouteErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "RouteError";
  }
}

export interface WalkingRouter {
  /** A walking route between two points. Throws RouteError. */
  getWalkingRoute(origin: LatLng, destination: LatLng): Promise<WalkingRoute>;
}

/** A place found by name or address (navigation step C). */
export interface PlaceResult {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
}

export interface PlaceSearch {
  /** Places matching a name or address, nearest to `near` first. Throws RouteError ("not_configured" | "unavailable"). */
  search(query: string, near: LatLng | null): Promise<PlaceResult[]>;
}
