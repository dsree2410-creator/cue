import { PermissionsAndroid, Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";
import type { PositionFix } from "@/services/contracts/device.ts";

// Guiding that keeps going with Cue in the background (2026-11-23, user's
// choice "directions + glasses"). Native side: modules/cue-background — a
// "location" foreground service with a "Cue is guiding" notification, and
// GPS fixes that keep arriving in the background (expo-location stops its
// own when the app leaves the screen). Null in a build without the module
// (an older APK, Jest, iOS): Guiding then stops when backgrounded, as before.

interface NativeCueBackground {
  isSupported(): boolean;
  start(title: string, text: string): Promise<void>;
  stop(): Promise<void>;
  addListener(event: "onLocation", listener: (e: { latitude: number; longitude: number; accuracy: number | null }) => void): { remove(): void };
}

function load(): NativeCueBackground | null {
  if (Platform.OS !== "android") return null;
  try {
    const native = requireOptionalNativeModule<NativeCueBackground>("CueBackground");
    return native?.isSupported() ? native : null;
  } catch {
    return null;
  }
}

const native = load();
let running = false;
/** Why the last start() failed, for the Guiding screen (null: running, or never started). */
let lastProblem: string | null = null;

export const backgroundGuiding = {
  /** This build can keep guiding in the background. */
  available: native !== null,

  /** The service is on: GPS comes from it (foreground and background alike). */
  isRunning(): boolean {
    return running;
  },

  /** Why background guiding isn't on, or null. Shown on the Guiding screen. */
  problem(): string | null {
    return lastProblem;
  },

  /** Start while Cue is on screen. False if it couldn't (no module, or Android refused). */
  async start(title: string, text: string): Promise<boolean> {
    if (!native) {
      lastProblem = "this build of Cue doesn't include it";
      return false;
    }
    if (running) return true;
    // Android 13+: the "Cue is guiding" notification needs this to be visible; guiding works either way.
    if (Platform.OS === "android" && Number(Platform.Version) >= 33) {
      await PermissionsAndroid.request("android.permission.POST_NOTIFICATIONS" as never).catch(() => undefined);
    }
    try {
      await native.start(title, text);
      running = true;
      lastProblem = null;
      return true;
    } catch (err) {
      lastProblem = err instanceof Error ? err.message : String(err);
      // eslint-disable-next-line no-console
      console.warn("[cue] Background guiding could not start:", lastProblem);
      return false;
    }
  },

  async stop(): Promise<void> {
    if (!native || !running) return;
    running = false;
    await native.stop().catch(() => undefined);
  },

  /** GPS fixes from the service. */
  watchPosition(onFix: (fix: PositionFix) => void): () => void {
    if (!native) return () => {};
    const sub = native.addListener("onLocation", (e) =>
      onFix({ latitude: e.latitude, longitude: e.longitude, accuracyMeters: e.accuracy ?? null }),
    );
    return () => sub.remove();
  },
};
