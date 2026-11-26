import type { DownloadSource } from "./contracts";

/** Mirrors get_latest_release_public() exactly — anon + authenticated,
 * Section 8. The website's only backend read; never the admin RPCs. */
export interface PublicRelease {
  version_name: string;
  version_code: number;
  release_notes: string;
  apk_size_bytes: number;
  published_at: string;
}

/** What the release-download Edge Function's 302 redirect implies once
 * resolved server-side — never the object key, matching that function's
 * own comment ("Never returns an object key"). */
export interface DownloadResolution {
  version_name: string;
  version_code: number;
  apk_file_name: string;
  url: string;
}

export interface PublicApi {
  getLatestRelease(): Promise<PublicRelease | null>;
  /** Mirrors release-download exactly (Section 7.3 #4): resolves "latest"
   * or a specific version_code among PUBLISHED releases only, records a
   * download, and returns a redirect target. Null when nothing matches —
   * the caller (the /android/[file] route, W18) turns that into a 404
   * without revealing whether the version_code exists at all. */
  getDownloadUrl(version: "latest" | number, source: DownloadSource): Promise<DownloadResolution | null>;
}
