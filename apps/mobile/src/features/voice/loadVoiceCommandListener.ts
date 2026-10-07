import type { ComponentType } from "react";
import Constants, { ExecutionEnvironment } from "expo-constants";

// The voice command listener needs a native module (expo-speech-recognition)
// that only exists in a Cue development/release build, not in Expo Go or
// Jest. Loading it here, lazily and guarded, keeps the app working there —
// without voice commands, and saying so in the dev log.
let cached: ComponentType | null | undefined;

export function loadVoiceCommandListener(): ComponentType | null {
  if (cached !== undefined) return cached;
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient || process.env.JEST_WORKER_ID) {
    cached = null;
    return cached;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = (require("./VoiceCommandListener.tsx") as typeof import("./VoiceCommandListener.tsx")).VoiceCommandListener;
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn("[cue] Voice commands unavailable in this build.", err);
    cached = null;
  }
  return cached;
}
