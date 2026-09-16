import { AppState as RNAppState } from "react-native";
import type { AppLifecycle, AppState } from "@/services/contracts/device.ts";

export class DeviceAppLifecycle implements AppLifecycle {
  getCurrentState(): AppState {
    return (RNAppState.currentState as AppState) ?? "active";
  }

  addStateListener(callback: (state: AppState) => void): () => void {
    const subscription = RNAppState.addEventListener("change", (state) => callback(state as AppState));
    return () => subscription.remove();
  }
}
