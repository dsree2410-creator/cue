import type { ComponentType } from "react";
import Constants, { ExecutionEnvironment } from "expo-constants";
import type { ObstacleCameraProps } from "./ObstacleCamera.tsx";

// ObstacleCamera needs native modules (react-native-executorch, Skia) that
// only exist in a Cue development/release build, not in Expo Go or Jest.
// Loading it here, lazily and guarded, keeps every other screen working in
// those environments: no camera component → Guiding says obstacle
// detection is off (nothing is simulated in its place).
let cached: ComponentType<ObstacleCameraProps> | null | undefined;

export function loadObstacleCamera(): ComponentType<ObstacleCameraProps> | null {
  if (cached !== undefined) return cached;
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    cached = null;
    return cached;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = (require("./ObstacleCamera.tsx") as typeof import("./ObstacleCamera.tsx")).ObstacleCamera;
  } catch (err) {
    // The one diagnostic a tester has when a build is missing the native
    // runtime: without it, "why is obstacle detection off?" has no answer.
    // eslint-disable-next-line no-console
    console.warn("[cue] Obstacle detection unavailable in this build (missing native runtime).", err);
    cached = null;
  }
  return cached;
}
