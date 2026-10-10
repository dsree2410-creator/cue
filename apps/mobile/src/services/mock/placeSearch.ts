import type { PlaceResult, PlaceSearch } from "@/services/contracts/navigation.ts";
import { offset, type LatLng } from "@/services/navigation/geo.ts";

/** Mock backend (development without Supabase): one made-up place 500 m north of you. */
export class MockPlaceSearch implements PlaceSearch {
  async search(query: string, near: LatLng | null): Promise<PlaceResult[]> {
    const at = offset(near ?? { latitude: 12.9716, longitude: 77.5946 }, 0, 500);
    return [{ id: `mock-${query.toLowerCase()}`, name: query.trim(), address: "Main Road", ...at }];
  }
}
