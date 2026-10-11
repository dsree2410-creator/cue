import type {
  ActivityService,
  EmergencyContactInput,
  EmergencyContactRecord,
  EmergencyContactRepository,
  NewSavedPlaceInput,
  PlacesRepository,
  ProfileRecord,
  ProfileRepository,
  SavedPlaceRecord,
  SettingsRepository,
  UserSettingsRecord,
} from "@/services/contracts/backend.ts";
import { withPriorities } from "@/services/contracts/backend.ts";
import { supabaseClient } from "./supabaseClient.ts";

/** Phase 4 (B1) — real Supabase-backed implementations of the same
 * repository contracts Phase 2's mocks implement (Section 1: no screen
 * changes). Each method resolves "who is asking" fresh via
 * auth.getUser() rather than caching a userId at construction time — this
 * class has no per-user state of its own, matching the same
 * per-request-safety principle apps/web's SupabaseAdminBackend follows
 * (docs/phase-4-report.md). Not exercised against a live project in this
 * sandbox — see docs/local-setup.md. */
async function currentUserId(): Promise<string> {
  const { data, error } = await supabaseClient().auth.getUser();
  if (error || !data.user) throw new Error("No active session.");
  return data.user.id;
}

export class RealProfileRepository implements ProfileRepository {
  async getProfile(): Promise<ProfileRecord> {
    const userId = await currentUserId();
    const client = supabaseClient();
    const [{ data: profile, error: profileError }, { data: userData, error: userError }] = await Promise.all([
      client.from("profiles").select("id, full_name, terms_accepted_at, last_active_at").eq("id", userId).single(),
      client.auth.getUser(),
    ]);
    if (profileError) throw profileError;
    if (userError || !userData.user) throw new Error("No active session.");
    return {
      id: profile.id as string,
      fullName: profile.full_name as string,
      email: userData.user.email ?? "",
      termsAcceptedAt: profile.terms_accepted_at as string,
      lastActiveAt: profile.last_active_at as string | null,
    };
  }

  async updateFullName(fullName: string): Promise<ProfileRecord> {
    const userId = await currentUserId();
    // profiles' RLS grants app users UPDATE on full_name only (column-level
    // grant, Section 6.2) — sending any other column here would fail with
    // a permission error before RLS is even evaluated, same as the RPC
    // layer's own documented behavior.
    const { error } = await supabaseClient().from("profiles").update({ full_name: fullName }).eq("id", userId);
    if (error) throw error;
    return this.getProfile();
  }
}

export class RealSettingsRepository implements SettingsRepository {
  async getSettings(): Promise<UserSettingsRecord> {
    const userId = await currentUserId();
    const { data, error } = await supabaseClient()
      .from("user_settings")
      .select("alert_detail, spatial_tone, duck_under_talkback")
      .eq("user_id", userId)
      .single();
    if (error) throw error;
    return { alertDetail: data.alert_detail, spatialTone: data.spatial_tone, duckUnderTalkback: data.duck_under_talkback };
  }

  async updateSettings(patch: Partial<UserSettingsRecord>): Promise<UserSettingsRecord> {
    const userId = await currentUserId();
    const row: Record<string, unknown> = {};
    if (patch.alertDetail !== undefined) row.alert_detail = patch.alertDetail;
    if (patch.spatialTone !== undefined) row.spatial_tone = patch.spatialTone;
    if (patch.duckUnderTalkback !== undefined) row.duck_under_talkback = patch.duckUnderTalkback;

    const { error } = await supabaseClient().from("user_settings").update(row).eq("user_id", userId);
    if (error) throw error;
    return this.getSettings();
  }
}

function toSavedPlaceRecord(row: Record<string, unknown>): SavedPlaceRecord {
  return {
    id: row.id as string,
    label: row.label as string,
    icon: row.icon as SavedPlaceRecord["icon"],
    addressText: row.address_text as string,
    latitude: row.latitude as number,
    longitude: row.longitude as number,
    note: (row.note as string | null) ?? undefined,
    sortOrder: row.sort_order as number,
  };
}

export class RealPlacesRepository implements PlacesRepository {
  async listPlaces(): Promise<SavedPlaceRecord[]> {
    const userId = await currentUserId();
    const { data, error } = await supabaseClient()
      .from("saved_places")
      .select("id, label, icon, address_text, latitude, longitude, note, sort_order")
      .eq("user_id", userId)
      .order("sort_order", { ascending: true });
    if (error) throw error;
    return (data ?? []).map(toSavedPlaceRecord);
  }

  async addPlace(input: NewSavedPlaceInput): Promise<SavedPlaceRecord> {
    const userId = await currentUserId();
    const places = await this.listPlaces();
    const { data, error } = await supabaseClient()
      .from("saved_places")
      .insert({
        user_id: userId,
        label: input.label,
        icon: input.icon,
        address_text: input.addressText,
        latitude: input.latitude,
        longitude: input.longitude,
        note: input.note ?? null,
        sort_order: places.length,
      })
      .select("id, label, icon, address_text, latitude, longitude, note, sort_order")
      .single();
    if (error) {
      // The 20-per-user cap (private.enforce_saved_places_limit) raises
      // 23514 with a message meant to be shown as-is (Section 5.1) — same
      // convention MockPlacesRepository's own thrown Error already uses.
      if (error.code === "23514") throw new Error(error.message);
      throw error;
    }
    return toSavedPlaceRecord(data);
  }

  async deletePlace(id: string): Promise<void> {
    const userId = await currentUserId();
    // RLS (saved_places_all_own) already limits this to the caller's own rows;
    // the user_id filter says so explicitly. Asking for the deleted rows back
    // tells a real delete apart from one that matched nothing.
    const { data, error } = await supabaseClient().from("saved_places").delete().eq("id", id).eq("user_id", userId).select("id");
    if (error) throw error;
    if (!data?.length) throw new Error("That place was not found.");
  }
}

export class RealEmergencyContactRepository implements EmergencyContactRepository {
  async listContacts(): Promise<EmergencyContactRecord[]> {
    const userId = await currentUserId();
    const { data, error } = await supabaseClient()
      .from("emergency_contacts")
      .select("name, relationship, phone_e164, priority")
      .eq("user_id", userId)
      .order("priority", { ascending: true });
    if (error) throw error;
    return (data ?? []).map((row) => ({ name: row.name, relationship: row.relationship, phoneE164: row.phone_e164, priority: row.priority }));
  }

  /** One RPC (set_emergency_contacts) so a reorder is a single transaction:
   * a half-applied reorder would collide on the (user_id, priority) key. */
  async saveContacts(contacts: EmergencyContactInput[]): Promise<EmergencyContactRecord[]> {
    const { error } = await supabaseClient().rpc("set_emergency_contacts", {
      p_contacts: contacts.map((c) => ({ name: c.name, relationship: c.relationship, phone_e164: c.phoneE164 })),
    });
    if (error) throw error;
    return withPriorities(contacts);
  }
}

export class RealActivityService implements ActivityService {
  async recordAppActivity(versionCode: number, versionName: string): Promise<void> {
    const { error } = await supabaseClient().rpc("record_app_activity", { p_version_code: versionCode, p_version_name: versionName });
    if (error) throw error;
  }
}
