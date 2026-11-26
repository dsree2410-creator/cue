import AsyncStorage from "@react-native-async-storage/async-storage";

const MANDATORY_UPDATE_FLAG_KEY = "cue.update.mandatoryRequired.v1";

/**
 * M10's "sticky" mandatory-update flag: persisted across restarts so a
 * device that was already blocked stays blocked if the next launch's
 * update check fails outright (network loss) rather than silently letting
 * an unpatched build back in. Only a check that *succeeds* and reports
 * `update_required: false` clears it — a failed check leaves it exactly as
 * it was.
 */
export async function persistMandatoryUpdateFlag(required: boolean): Promise<void> {
  if (required) {
    await AsyncStorage.setItem(MANDATORY_UPDATE_FLAG_KEY, "1");
  } else {
    await AsyncStorage.removeItem(MANDATORY_UPDATE_FLAG_KEY);
  }
}

export async function readMandatoryUpdateFlag(): Promise<boolean> {
  return (await AsyncStorage.getItem(MANDATORY_UPDATE_FLAG_KEY)) === "1";
}
