// Profile / settings / places / emergency contact / update / activity —
// mirrors Phase 1's tables and RPCs exactly (packages/shared/src/schemas.ts
// and docs/phase-1-report.md). Field names inside UpdateStatus deliberately
// stay snake_case because that's the literal JSON shape
// get_app_update_status returns; everything else uses camelCase per this
// app's own TS conventions.
import type { AlertDetail, SavedPlaceIcon } from "@cue/shared";

export interface ProfileRecord {
  id: string;
  fullName: string;
  email: string;
  termsAcceptedAt: string;
  lastActiveAt: string | null;
}

export interface ProfileRepository {
  getProfile(): Promise<ProfileRecord>;
  /** Only full_name is ever writable from the client (Phase 1 RLS: a
   * column-level grant restricts app users to this one field). */
  updateFullName(fullName: string): Promise<ProfileRecord>;
}

export interface UserSettingsRecord {
  alertDetail: AlertDetail;
  spatialTone: boolean;
  duckUnderTalkback: boolean;
}

export interface SettingsRepository {
  getSettings(): Promise<UserSettingsRecord>;
  updateSettings(patch: Partial<UserSettingsRecord>): Promise<UserSettingsRecord>;
}

export interface SavedPlaceRecord {
  id: string;
  label: string;
  icon: SavedPlaceIcon;
  addressText: string;
  latitude: number;
  longitude: number;
  note?: string;
  sortOrder: number;
}

export interface NewSavedPlaceInput {
  label: string;
  icon: SavedPlaceIcon;
  addressText: string;
  latitude: number;
  longitude: number;
  note?: string;
}

export const MAX_SAVED_PLACES = 20;

export interface PlacesRepository {
  listPlaces(): Promise<SavedPlaceRecord[]>;
  /** Throws when the caller already has MAX_SAVED_PLACES places. */
  addPlace(input: NewSavedPlaceInput): Promise<SavedPlaceRecord>;
  /** Deletes one of the caller's saved places (long press on Places). Throws if it wasn't deleted. */
  deletePlace(id: string): Promise<void>;
}

/** Up to this many emergency contacts, called in priority order (PS7). */
export { MAX_EMERGENCY_CONTACTS } from "@cue/shared";

export interface EmergencyContactInput {
  name: string;
  relationship: string;
  phoneE164: string;
}

export interface EmergencyContactRecord extends EmergencyContactInput {
  /** 1 is called first. Always 1..n with no gaps: it is the contact's place in the list. */
  priority: number;
}

export interface EmergencyContactRepository {
  /** Highest priority first; empty when none is set. */
  listContacts(): Promise<EmergencyContactRecord[]>;
  /** Replaces the whole list in one go; array order is the priority order. */
  saveContacts(contacts: EmergencyContactInput[]): Promise<EmergencyContactRecord[]>;
}

/** Array order → priorities 1..n. */
export function withPriorities(contacts: EmergencyContactInput[]): EmergencyContactRecord[] {
  return contacts.map((c, i) => ({ name: c.name, relationship: c.relationship, phoneE164: c.phoneE164, priority: i + 1 }));
}

// Exactly the JSON shape of public.get_app_update_status (Phase 1, plus
// apk_sha256 added in Phase 4's A2 — see docs/phase-4-report.md).
export interface UpdateStatus {
  update_available: boolean;
  update_required: boolean;
  latest: {
    version_name: string;
    version_code: number;
    release_notes: string;
    apk_size_bytes: number;
    apk_sha256: string | null;
    published_at: string;
  } | null;
}

export interface UpdateService {
  getUpdateStatus(installedVersionCode: number): Promise<UpdateStatus>;
}

export interface ActivityService {
  recordAppActivity(versionCode: number, versionName: string): Promise<void>;
}
