import { FunctionsHttpError } from "@supabase/supabase-js";
import { RouteError, type PlaceResult, type PlaceSearch } from "@/services/contracts/navigation.ts";
import type { LatLng } from "@/services/navigation/geo.ts";
import { supabaseClient } from "./supabaseClient.ts";

/** Navigation step C: place search through the place-search Edge Function, which holds the Google key. */
export class RealPlaceSearch implements PlaceSearch {
  async search(query: string, near: LatLng | null): Promise<PlaceResult[]> {
    const { data, error } = await supabaseClient().functions.invoke<{ places: PlaceResult[] }>("place-search", {
      body: { query, near: near ? { latitude: near.latitude, longitude: near.longitude } : null },
    });
    if (error) {
      let code: "not_configured" | "unavailable" = "unavailable";
      if (error instanceof FunctionsHttpError) {
        try {
          const body = (await (error.context as Response).json()) as { error?: { code?: string } };
          if (body.error?.code === "not_configured") code = "not_configured";
        } catch {
          // Not JSON: keep "unavailable".
        }
      }
      throw new RouteError(code, error.message);
    }
    return data?.places ?? [];
  }
}
