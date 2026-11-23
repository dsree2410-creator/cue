import * as Location from "expo-location";
import type { LocationProvider, PositionFix } from "@/services/contracts/device.ts";
import { backgroundGuiding } from "./backgroundGuiding.ts";

const toFix = (p: Location.LocationObject): PositionFix => ({
  latitude: p.coords.latitude,
  longitude: p.coords.longitude,
  accuracyMeters: p.coords.accuracy ?? null,
});

export class DeviceLocationProvider implements LocationProvider {
  // Step C fix: Location.getCurrentPositionAsync({}) gives a quick, rough
  // position (Wi-Fi or cell tower, often 100 m+ off, sometimes an old one),
  // which put routes and "about 400 metres" in the wrong place. Instead,
  // GPS at full accuracy is watched until a fix is good enough, or the
  // wait is over (then the best fix seen).
  async getCurrentPosition(opts: { maxWaitMs?: number; goodEnoughMeters?: number } = {}): Promise<PositionFix> {
    const maxWaitMs = opts.maxWaitMs ?? 10000;
    const goodEnough = opts.goodEnoughMeters ?? 20;
    let best: PositionFix | null = null;
    let subscription: Location.LocationSubscription | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let done = false;
    try {
      return await new Promise<PositionFix>((resolve, reject) => {
        timer = setTimeout(() => (best ? resolve(best) : reject(new Error("No GPS fix in time"))), maxWaitMs);
        Location.watchPositionAsync({ accuracy: Location.Accuracy.BestForNavigation, timeInterval: 500, distanceInterval: 0 }, (p) => {
          const fix = toFix(p);
          if (!best || (fix.accuracyMeters ?? Infinity) <= (best.accuracyMeters ?? Infinity)) best = fix;
          if ((fix.accuracyMeters ?? Infinity) <= goodEnough) resolve(fix);
        }).then(
          // A fix can arrive before the subscription does: stop it then.
          (s) => (done ? s.remove() : (subscription = s)),
          (err: unknown) => reject(err instanceof Error ? err : new Error(String(err))),
        );
      });
    } finally {
      done = true;
      if (timer) clearTimeout(timer);
      (subscription as Location.LocationSubscription | null)?.remove();
    }
  }

  async addressOf(position: { latitude: number; longitude: number }): Promise<string | null> {
    try {
      const [a] = await Location.reverseGeocodeAsync(position);
      if (!a) return null;
      // "12-2-417, Road No. 12, Banjara Hills, Hyderabad" — whatever parts the geocoder knows, without repeats.
      const street = [a.streetNumber, a.street].filter(Boolean).join(" ");
      const parts = [a.name && a.name !== a.streetNumber ? a.name : null, street || null, a.district, a.subregion ?? a.city, a.city]
        .filter((p): p is string => Boolean(p && p.trim()))
        .filter((p, i, all) => all.findIndex((q) => q.toLowerCase() === p.toLowerCase()) === i);
      return parts.length ? parts.join(", ").slice(0, 200) : null;
    } catch {
      return null;
    }
  }

  // Navigation step A: the most accurate mode the phone has (GPS, not just
  // Wi-Fi/cell), a fix every second or every metre walked.
  async watchPosition(onFix: (fix: PositionFix) => void): Promise<() => void> {
    // While Guiding's background service runs, its GPS fixes keep coming with
    // Cue in the background; expo-location's stop as soon as Cue leaves the screen.
    if (backgroundGuiding.isRunning()) return backgroundGuiding.watchPosition(onFix);
    const subscription = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 1 },
      (p) => onFix(toFix(p)),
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
