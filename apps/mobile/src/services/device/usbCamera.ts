import type { ComponentType } from "react";
import { Platform, type ViewProps } from "react-native";
import { requireNativeView, requireOptionalNativeModule } from "expo";

// The camera clipped to the user's glasses, plugged into the phone's USB-C
// port (native side: modules/cue-usb-camera). Only in a Cue build that
// includes that module; anywhere else (Expo Go, Jest, iOS) `usbCamera` is
// null and Guiding just uses the phone's camera.

export interface UsbCameraStatus {
  /** A USB camera is plugged in. */
  attached: boolean;
  /** Cue has it open and streaming. */
  open: boolean;
  /** The camera's own name, e.g. "USB 2.0 Camera". */
  name: string | null;
  width: number;
  height: number;
  /** What changed, on an onChange event. */
  reason?: "attached" | "detached" | "opened" | "closed" | null;
}

export interface UsbCameraPhoto {
  uri: string;
  width: number;
  height: number;
}

export interface UsbCamera {
  getStatus(): UsbCameraStatus;
  /** Start reporting plugs and unplugs to onChange listeners. */
  startWatching(): void;
  /** Asks Android's "Allow Cue to access…" the first time. Rejects with a coded error. */
  open(): Promise<UsbCameraStatus>;
  close(): Promise<void>;
  /** The newest frame as a JPEG in the app's cache (quality 10–100). */
  takePhoto(quality: number): Promise<UsbCameraPhoto>;
  addListener(event: "onChange", listener: (status: UsbCameraStatus) => void): { remove(): void };
}

interface NativeUsbCamera extends UsbCamera {
  isSupported(): boolean;
}

function load(): UsbCamera | null {
  if (Platform.OS !== "android") return null;
  try {
    const native = requireOptionalNativeModule<NativeUsbCamera>("CueUsbCamera");
    return native?.isSupported() ? native : null;
  } catch {
    return null;
  }
}

export const usbCamera: UsbCamera | null = load();

/** Live picture from the glasses camera, drawn while the camera is open (for testing what it sees).
 * Null in a build without the preview view (made before it was added): the screen shows a plain box. */
function loadPreview(): ComponentType<ViewProps> | null {
  if (!usbCamera) return null;
  try {
    // Builds from before the preview have no hasPreview().
    const native = requireOptionalNativeModule<{ hasPreview?: () => boolean }>("CueUsbCamera");
    if (typeof native?.hasPreview !== "function" || !native.hasPreview()) return null;
    return requireNativeView<ViewProps>("CueUsbCamera");
  } catch {
    return null;
  }
}

export const UsbCameraPreview: ComponentType<ViewProps> | null = loadPreview();
