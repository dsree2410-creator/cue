import { FunctionsHttpError } from "@supabase/supabase-js";
import { RouteError, type RouteErrorCode, type WalkingRouter } from "@/services/contracts/navigation.ts";
import type { LatLng } from "@/services/navigation/geo.ts";
import { toWalkingRoute, type WalkingRoute, type WalkingRouteResponse } from "@/services/navigation/route.ts";
import { supabaseClient } from "./supabaseClient.ts";

const KNOWN: RouteErrorCode[] = ["not_configured", "no_route", "too_far"];

/** Navigation step A: routes come from the walking-route Edge Function, which holds the Google key. */
export class RealWalkingRouter implements WalkingRouter {
  async getWalkingRoute(origin: LatLng, destination: LatLng): Promise<WalkingRoute> {
    const { data, error } = await supabaseClient().functions.invoke<WalkingRouteResponse>("walking-route", {
      body: { origin: pick(origin), destination: pick(destination) },
    });
    if (error) {
      let code: RouteErrorCode = "unavailable";
      if (error instanceof FunctionsHttpError) {
        try {
          const body = (await (error.context as Response).json()) as { error?: { code?: string } };
          const c = body.error?.code as RouteErrorCode | undefined;
          if (c && KNOWN.includes(c)) code = c;
        } catch {
          // Not JSON: keep "unavailable".
        }
      }
      throw new RouteError(code, error.message);
    }
    if (!data?.steps) throw new RouteError("unavailable", "Empty route response");
    return toWalkingRoute(data);
  }
}

const pick = (p: LatLng): LatLng => ({ latitude: p.latitude, longitude: p.longitude });
