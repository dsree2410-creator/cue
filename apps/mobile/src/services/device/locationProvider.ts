import * as Location from "expo-location";
import type { GeoPosition, LocationProvider, PositionFix } from "@/services/contracts/device.ts";

export class DeviceLocationProvider implements LocationProvider {
  async getCurrentPosition(): Promise<GeoPosition> {
    const position = await Location.getCurrentPositionAsync({});
    return {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    };
  }

  // Navigation step A: the most accurate mode the phone has (GPS, not just
  // Wi-Fi/cell), a fix every second or every metre walked.
  async watchPosition(onFix: (fix: PositionFix) => void): Promise<() => void> {
    const subscription = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 1 },
      (p) => onFix({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracyMeters: p.coords.accuracy ?? null }),
    );
    return () => subscription.remove();
  }

  async watchHeading(onHeading: (degrees: number) => void): Promise<() => void> {
    const subscription = await Location.watchHeadingAsync((h) => {
      // trueHeading is -1 when the phone can't work it out; magnetic north is close enough then.
      const degrees = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
      if (degrees >= 0) onHeading(degrees);
    });
    return () => subscription.remove();
  }
}
