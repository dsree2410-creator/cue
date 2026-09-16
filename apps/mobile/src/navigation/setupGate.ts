import AsyncStorage from "@react-native-async-storage/async-storage";

const SETUP_COMPLETE_KEY = "cue.setup.complete.v1";

/**
 * M14: setup completion is persisted per device so a signed-in user whose
 * device already finished permissions/pairing/aim/practice isn't asked to
 * repeat it — set once practice's "Finish setup"/"Skip the rest" button is
 * pressed (both labels drive the same finishSetup action in the
 * prototype), read by Home to decide whether its status rows should route
 * back into the relevant setup step (a routing concept the prototype never
 * needed, since it has no signed-in-but-incomplete state).
 */
export async function persistSetupComplete(): Promise<void> {
  await AsyncStorage.setItem(SETUP_COMPLETE_KEY, "1");
}

export async function readSetupComplete(): Promise<boolean> {
  return (await AsyncStorage.getItem(SETUP_COMPLETE_KEY)) === "1";
}
