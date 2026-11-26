import { requireOptionalNativeModule } from "expo";
import { File, Paths } from "expo-file-system";
import type { ApkDownloader, DownloadProgress } from "@/services/contracts/device.ts";

const APK_FILE_NAME = "cue-update.apk";

/**
 * Section 9: "a free-space check against apk_size_bytes before starting, a
 * downloaded-size check against apk_size_bytes afterwards." Downloads land
 * in the app's cache directory (never a location a content:// URI can't be
 * minted for) and are handed to PackageInstaller as a file:// URI, which it
 * converts to content:// before invoking the install intent.
 */
/** modules/cue-file-hash: streaming SHA-256 of a local file (security audit, 2026-11-26). */
type FileHash = { sha256(uri: string): Promise<string> };

export class DeviceApkDownloader implements ApkDownloader {
  private abortController: AbortController | null = null;

  async getFreeDiskSpaceBytes(): Promise<number> {
    return Paths.availableDiskSpace;
  }

  async download(
    url: string,
    opts: { expectedSizeBytes: number; expectedSha256?: string | null; onProgress?: (p: DownloadProgress) => void },
  ): Promise<{ localUri: string }> {
    const freeSpace = await this.getFreeDiskSpaceBytes();
    if (freeSpace < opts.expectedSizeBytes) {
      throw new Error("insufficient_storage");
    }

    this.abortController = new AbortController();
    const destination = new File(Paths.cache, APK_FILE_NAME);

    let file: File;
    try {
      file = await File.downloadFileAsync(url, destination, {
        idempotent: true,
        signal: this.abortController.signal,
        onProgress: opts.onProgress,
      });
    } finally {
      this.abortController = null;
    }

    if (!file.exists || (file.size ?? 0) < opts.expectedSizeBytes) {
      throw new Error("incomplete_download");
    }

    // The file must be exactly the APK that was published (the portal records
    // its SHA-256 when publishing). A different file is deleted, never installed.
    if (opts.expectedSha256) {
      const hasher = requireOptionalNativeModule<FileHash>("CueFileHash");
      const actual = hasher ? await hasher.sha256(file.uri) : null;
      if (actual?.toLowerCase() !== opts.expectedSha256.toLowerCase()) {
        file.delete();
        throw new Error("checksum_mismatch");
      }
    }

    return { localUri: file.uri };
  }

  async cancel(): Promise<void> {
    this.abortController?.abort();
  }

  async deleteFile(localUri: string): Promise<void> {
    const file = new File(localUri);
    if (file.exists) {
      file.delete();
    }
  }
}
