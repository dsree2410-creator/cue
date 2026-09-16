import { Linking, PermissionsAndroid, Platform } from "react-native";
import * as Location from "expo-location";
import type { PermissionsService, PermissionStatus } from "@/services/contracts/device.ts";

// Camera/microphone are permission-only in Phase 2 (detection and voice
// input are simulated — Section 1), so this uses React Native's built-in
// PermissionsAndroid rather than pulling in expo-camera/expo-av just to ask
// for a grant nothing yet reads from.
function toStatus(granted: boolean, canAskAgain: boolean): PermissionStatus {
  if (granted) return "granted";
  return canAskAgain ? "denied" : "permanently_denied";
}

async function requestAndroidPermission(permission: string): Promise<PermissionStatus> {
  const result = await PermissionsAndroid.request(permission as never);
  if (result === PermissionsAndroid.RESULTS.GRANTED) return "granted";
  if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) return "permanently_denied";
  return "denied";
}

async function checkAndroidPermission(permission: string): Promise<PermissionStatus> {
  const granted = await PermissionsAndroid.check(permission as never);
  return granted ? "granted" : "undetermined";
}

export class DevicePermissionsService implements PermissionsService {
  async getCameraStatus(): Promise<PermissionStatus> {
    return checkAndroidPermission(PermissionsAndroid.PERMISSIONS.CAMERA);
  }
  async requestCamera(): Promise<PermissionStatus> {
    return requestAndroidPermission(PermissionsAndroid.PERMISSIONS.CAMERA);
  }

  async getMicrophoneStatus(): Promise<PermissionStatus> {
    return checkAndroidPermission(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
  }
  async requestMicrophone(): Promise<PermissionStatus> {
    return requestAndroidPermission(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
  }

  async getLocationStatus(): Promise<PermissionStatus> {
    const { status, canAskAgain } = await Location.getForegroundPermissionsAsync();
    return toStatus(status === Location.PermissionStatus.GRANTED, canAskAgain);
  }
  async requestLocation(): Promise<PermissionStatus> {
    const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
    return toStatus(status === Location.PermissionStatus.GRANTED, canAskAgain);
  }

  async openAppSettings(): Promise<void> {
    if (Platform.OS === "android") {
      await Linking.openSettings();
    }
  }
}
