import { useEffect } from "react";
import { usbCamera } from "@/services/device/usbCamera.ts";
import { services } from "@/services/container.ts";
import { glassesCameraInUse } from "./glassesCamera.ts";

/**
 * Asks for the glasses camera as soon as it is plugged in, on any screen
 * (2026-11-23, user's request). Android shows "Allow Cue to access <camera>?"
 * the first time a USB device is opened, and again after each re-plug. When
 * that happened inside Guiding, the question took Cue off screen for a moment
 * and Guiding stopped. Now it is answered at plug-in: Cue opens the camera
 * (which asks), then closes it again unless a screen is using it.
 */
export function GlassesPermissionAsker() {
  useEffect(() => {
    const camera = usbCamera;
    if (!camera) return;
    let asking = false;
    const ask = () => {
      if (asking || services.appLifecycle.getCurrentState() !== "active") return;
      const status = camera.getStatus();
      if (!status.attached || status.open) return;
      asking = true;
      camera
        .open()
        .then(
          () => {
            // Granted (or already allowed). Release it unless Guiding / Read text took it meanwhile.
            if (!glassesCameraInUse(camera)) void camera.close().catch(() => undefined);
          },
          () => undefined, // refused, busy or unplugged: Guiding tries again when it needs it
        )
        .finally(() => {
          asking = false;
        });
    };
    const sub = camera.addListener("onChange", (status) => {
      if (status.reason === "attached") ask();
    });
    camera.startWatching();
    ask(); // already plugged in when Cue starts
    return () => sub.remove();
  }, []);
  return null;
}
