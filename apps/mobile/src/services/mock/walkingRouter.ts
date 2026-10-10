import type { WalkingRouter } from "@/services/contracts/navigation.ts";
import type { LatLng } from "@/services/navigation/geo.ts";
import { straightLineRoute, type WalkingRoute } from "@/services/navigation/route.ts";

/** Mock backend (development without Supabase): a straight line to the place. */
export class MockWalkingRouter implements WalkingRouter {
  async getWalkingRoute(origin: LatLng, destination: LatLng): Promise<WalkingRoute> {
    return straightLineRoute(origin, destination);
  }
}
