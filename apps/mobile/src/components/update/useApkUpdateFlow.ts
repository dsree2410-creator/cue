import { useRef, useState } from "react";
import { downloadLinkFor } from "@cue/shared";
import { services } from "@/services/container.ts";
import { updateCopy } from "@/copy/index.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";

export type UpdatePhase =
  | { kind: "idle" }
  | { kind: "downloading"; percent: number }
  | { kind: "installing" }
  | { kind: "failed"; reason: "space" | "network" };

export interface UpdateTarget {
  version_name: string;
  version_code: number;
  apk_size_bytes: number;
  /** The published APK's SHA-256 (lowercase hex). The download must match it. */
  apk_sha256?: string | null;
}

/**
 * Section 9's download/install path, shared by the optional and mandatory
 * update screens: a free-space check before starting, then
 * ApkDownloader.download (which itself verifies the downloaded size
 * against apk_size_bytes — Section 9), then PackageInstaller.install via a
 * content:// URI. Android reports nothing back once the install intent is
 * launched, so "installing" is this flow's last observable phase; whether
 * it actually succeeded is only knowable on the next app launch (see
 * src/app/index.tsx, which compares the sticky mandatory-update flag
 * against a fresh check).
 */
export function useApkUpdateFlow(latest: UpdateTarget) {
  const speech = useSpeechController();
  const [phase, setPhase] = useState<UpdatePhase>({ kind: "idle" });
  const spokenMilestone = useRef(-1);

  async function start(): Promise<void> {
    const free = await services.apkDownloader.getFreeDiskSpaceBytes();
    if (free < latest.apk_size_bytes) {
      setPhase({ kind: "failed", reason: "space" });
      speech.speak(updateCopy.download.lowSpaceDetail);
      return;
    }

    setPhase({ kind: "downloading", percent: 0 });
    spokenMilestone.current = -1;
    speech.speak(updateCopy.download.startingSpoken);
    const url = downloadLinkFor(latest.version_name, latest.version_code);

    let localUri: string;
    try {
      const result = await services.apkDownloader.download(url, {
        expectedSizeBytes: latest.apk_size_bytes,
        expectedSha256: latest.apk_sha256 ?? null,
        onProgress: ({ bytesWritten, totalBytes }) => {
          const percent = totalBytes > 0 ? Math.round((bytesWritten / totalBytes) * 100) : 0;
          setPhase({ kind: "downloading", percent });
          const milestone = Math.floor(percent / 25) * 25;
          if (milestone > spokenMilestone.current && milestone > 0 && milestone < 100) {
            spokenMilestone.current = milestone;
            speech.speak(updateCopy.download.progressSpoken(milestone));
          }
        },
      });
      localUri = result.localUri;
    } catch {
      setPhase({ kind: "failed", reason: "network" });
      speech.speak(updateCopy.download.failedDetail);
      return;
    }

    speech.speak(updateCopy.download.doneSpoken);
    setPhase({ kind: "installing" });

    const canInstall = await services.packageInstaller.canInstallUnknownApps();
    if (!canInstall) {
      speech.speak(updateCopy.install.allowUnknownAppsSpoken);
      await services.packageInstaller.openInstallUnknownAppsSettings();
      setPhase({ kind: "idle" });
      return;
    }

    await services.packageInstaller.install(localUri);
  }

  async function cancel(): Promise<void> {
    await services.apkDownloader.cancel();
    setPhase({ kind: "idle" });
  }

  return { phase, start, cancel };
}
