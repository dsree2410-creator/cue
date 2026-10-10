import AsyncStorage from "@react-native-async-storage/async-storage";

// Navigation step A: "Practice walk" in Settings. On this phone only
// (it's a testing aid, not an account setting).
const KEY = "cue.practiceWalk";

export async function getPracticeWalk(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) === "1";
  } catch {
    return false;
  }
}

export async function setPracticeWalk(on: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    // Not saved: it stays as it was.
  }
}
