/** Mirrors get_latest_release_public() exactly — anon + authenticated,
 * Section 8. The website's only backend read; never the admin RPCs. */
export interface PublicRelease {
  version_name: string;
  version_code: number;
  release_notes: string;
  apk_size_bytes: number;
  published_at: string;
}

export interface PublicApi {
  getLatestRelease(): Promise<PublicRelease | null>;
}
