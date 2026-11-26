import { services } from "@/services/container.ts";
import type { PermissionStatus } from "@/services/contracts/device.ts";
import { mainCopy } from "@/copy/index.ts";

export type PermissionKind = "camera" | "mic" | "location";

// Found on the phone (2026-11-23): after a permission has been denied (twice,
// or with "Don't ask again"), Android stops showing its popup and answers
// "denied" at once. Cue then looked like it switched the permission by itself
// with no popup. Now, whenever Android won't ask, Cue says so and opens its
// own page in Android Settings, the only place it can be turned on.

/** Android's answer for one permission, without asking. */
export function permissionStatus(kind: PermissionKind): Promise<PermissionStatus> {
  if (kind === "camera") return services.permissions.getCameraStatus();
  if (kind === "mic") return services.permissions.getMicrophoneStatus();
  return services.permissions.getLocationStatus();
}

function request(kind: PermissionKind): Promise<PermissionStatus> {
  if (kind === "camera") return services.permissions.requestCamera();
  if (kind === "mic") return services.permissions.requestMicrophone();
  return services.permissions.requestLocation();
}

/**
 * Granted already, or Android's popup asks the user. If Android won't show
 * the popup any more, `say` explains and Cue's settings page opens; the
 * answer is then "permanently_denied" (re-read it when the user comes back).
 */
export async function askPermission(kind: PermissionKind, say: (line: string) => void): Promise<PermissionStatus> {
  const current = await permissionStatus(kind);
  if (current === "granted") return current;
  const next = current === "permanently_denied" ? current : await request(kind);
  if (next === "permanently_denied") {
    say(mainCopy.openSettingsToAllow);
    await services.permissions.openAppSettings().catch(() => undefined);
  }
  return next;
}
