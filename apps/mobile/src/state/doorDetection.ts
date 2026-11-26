import AsyncStorage from "@react-native-async-storage/async-storage";

// Settings → Door detection (2026-11-23). Off until the user turns it on:
// it downloads CLIP's image model (about 350 MB) the first time Guiding or
// Detect obstacles runs with it on. Kept on this phone only (it is about
// this phone's storage and data, not the account).
const KEY = "cue.doorDetection.v1";

export async function readDoorDetection(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) === "1";
  } catch {
    return false;
  }
}

export async function writeDoorDetection(on: boolean): Promise<void> {
  await AsyncStorage.setItem(KEY, on ? "1" : "0");
}
