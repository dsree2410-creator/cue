// Real device capabilities (Section 1 table) — every implementation in
// services/device/ is real, tested against actual Android APIs (or
// documented as Not Verified where this sandbox has no device/emulator —
// see docs/phase-2-report.md).
import type { Session } from "./auth.ts";

export type PermissionStatus = "granted" | "denied" | "undetermined" | "permanently_denied";

export interface PermissionsService {
  getCameraStatus(): Promise<PermissionStatus>;
  requestCamera(): Promise<PermissionStatus>;
  getMicrophoneStatus(): Promise<PermissionStatus>;
  requestMicrophone(): Promise<PermissionStatus>;
  getLocationStatus(): Promise<PermissionStatus>;
  requestLocation(): Promise<PermissionStatus>;
  openAppSettings(): Promise<void>;
}

export interface SessionStorage {
  save(session: Session): Promise<void>;
  load(): Promise<Session | null>;
  clear(): Promise<void>;
}

export type AppState = "active" | "background" | "inactive";

export interface AppLifecycle {
  getCurrentState(): AppState;
  addStateListener(callback: (state: AppState) => void): () => void;
}

export interface Connectivity {
  isOnline(): Promise<boolean>;
  subscribe(callback: (online: boolean) => void): () => void;
}

export interface DownloadProgress {
  bytesWritten: number;
  totalBytes: number;
}

export interface ApkDownloader {
  /** Resolves with a file:// URI in app-private storage. Follows redirects
   * (release-download 302s to a presigned R2 URL — Section 9).
   * With expectedSha256, a file whose SHA-256 differs is deleted and the
   * download fails ("checksum_mismatch") instead of being installed. */
  download(
    url: string,
    opts: { expectedSizeBytes: number; expectedSha256?: string | null; onProgress?: (p: DownloadProgress) => void },
  ): Promise<{ localUri: string }>;
  cancel(): Promise<void>;
  deleteFile(localUri: string): Promise<void>;
  getFreeDiskSpaceBytes(): Promise<number>;
}

export interface PackageInstaller {
  canInstallUnknownApps(): Promise<boolean>;
  openInstallUnknownAppsSettings(): Promise<void>;
  /** Hands the file to the Android installer via a content:// URI (never
   * file://) — Section 9. Does not resolve when installation succeeds;
   * Android reports nothing back to the app. */
  install(localUri: string): Promise<void>;
}

export interface Dialer {
  callNumber(phoneE164: string): Promise<void>;
}

export interface ShareSheet {
  shareText(message: string): Promise<void>;
}

export interface GeoPosition {
  latitude: number;
  longitude: number;
}

/** A live GPS reading (navigation step A). */
export interface PositionFix extends GeoPosition {
  /** Horizontal accuracy in metres, when the phone reports it. */
  accuracyMeters: number | null;
}

export interface LocationProvider {
  /**
   * Where the phone is now, from GPS: waits (up to `maxWaitMs`) for a fix
   * accurate to `goodEnoughMeters`, else returns the best one it got.
   */
  getCurrentPosition(opts?: { maxWaitMs?: number; goodEnoughMeters?: number }): Promise<PositionFix>;
  /** Live GPS fixes, about one a second while walking. Resolves to a function that stops them. */
  watchPosition(onFix: (fix: PositionFix) => void): Promise<() => void>;
  /**
   * The street address at a position, from the phone's own geocoder (no
   * Google key involved). Null when none is known or there is no network.
   */
  addressOf(position: GeoPosition): Promise<string | null>;
  /** The phone's compass heading in degrees (0 = north). Resolves to a function that stops it. */
  watchHeading(onHeading: (degrees: number) => void): Promise<() => void>;
}

export interface KeepAwake {
  activate(tag: string): void;
  deactivate(tag: string): void;
}
