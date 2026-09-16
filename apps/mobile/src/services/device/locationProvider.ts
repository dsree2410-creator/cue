import * as Location from "expo-location";
import type { GeoPosition, LocationProvider } from "@/services/contracts/device.ts";

export class DeviceLocationProvider implements LocationProvider {
  async getCurrentPosition(): Promise<GeoPosition> {
    const position = await Location.getCurrentPositionAsync({});
    return {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    };
  }
}
