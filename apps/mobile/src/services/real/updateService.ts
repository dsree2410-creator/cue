import type { UpdateService, UpdateStatus } from "@/services/contracts/backend.ts";
import { supabaseClient } from "./supabaseClient.ts";

/** Phase 4 (B1) — real get_app_update_status RPC (Section 8, extended by
 * A2 to include apk_sha256). Callable by anon or authenticated (an
 * expired session must still learn about a mandatory update), so this
 * never checks for a session first — the RPC itself doesn't require one. */
export class RealUpdateService implements UpdateService {
  async getUpdateStatus(installedVersionCode: number): Promise<UpdateStatus> {
    const { data, error } = await supabaseClient().rpc("get_app_update_status", { installed_version_code: installedVersionCode });
    if (error) throw error;
    return data as UpdateStatus;
  }
}
