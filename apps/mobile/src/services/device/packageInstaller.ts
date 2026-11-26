import * as IntentLauncher from "expo-intent-launcher";
import * as FileSystemLegacy from "expo-file-system/legacy";
import Constants from "expo-constants";
import type { PackageInstaller } from "@/services/contracts/device.ts";

const FLAG_GRANT_READ_URI_PERMISSION = 0x00000001;
const FLAG_ACTIVITY_NEW_TASK = 0x10000000;
const APK_MIME_TYPE = "application/vnd.android.package-archive";

/**
 * Section 9. There is no direct API in any approved library (Section 3
 * doesn't include a native "can request package installs" check) to ask
 * Android up front whether Cue is allowed to install unknown apps, so
 * `canInstallUnknownApps()` is optimistic (`true`) — the real gate is
 * `install()` itself: if Android blocks it, the OS shows its own "allow
 * installs from this app" prompt, and `openInstallUnknownAppsSettings()`
 * is offered as the explicit fallback the copy in the update flow points
 * to. This is a documented limitation (docs/phase-2-report.md), not a
 * verified permission check.
 */
export class DevicePackageInstaller implements PackageInstaller {
  async canInstallUnknownApps(): Promise<boolean> {
    return true;
  }

  async openInstallUnknownAppsSettings(): Promise<void> {
    const packageName = Constants.expoConfig?.android?.package ?? "com.cue.app";
    await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.MANAGE_UNKNOWN_APP_SOURCES, {
      data: `package:${packageName}`,
    });
  }

  async install(localUri: string): Promise<void> {
    // Never a file:// URI (Section 9) — convert to a content:// URI so the
    // installer package can actually read it.
    const contentUri = await FileSystemLegacy.getContentUriAsync(localUri);
    await IntentLauncher.startActivityAsync("android.intent.action.VIEW", {
      data: contentUri,
      type: APK_MIME_TYPE,
      flags: FLAG_GRANT_READ_URI_PERMISSION | FLAG_ACTIVITY_NEW_TASK,
    });
    // Android never reports install success/failure back to the caller —
    // the next launch's version-code check (src/features/update) is the
    // only way the app learns whether it worked.
  }
}
