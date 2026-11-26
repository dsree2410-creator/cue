import type {
  AdminSession,
  AppUserRow,
  CreateReleaseInput,
  CreateReleaseResult,
  DashboardMetrics,
  InviteInput,
  InviteRecord,
  MemberUpdateAction,
  AdminRole,
  PagedResult,
  ReleaseListRow,
  ReleaseRecord,
  TeamListResponse,
  VersionDistributionRow,
} from "./contracts";

/** One method per Phase 1 RPC/Edge Function the portal calls with the
 * signed-in admin's own session — never the service role (Section 7.2).
 * Every method throws `ApiError` on failure, mirroring the real backend's
 * `{ error: { code, message } }` shape exactly. */
export interface AdminApi {
  /** Stands in for the admin_me() RPC this phase's backend needs to add
   * for real (docs/decisions.md's Phase 3 section — no client-callable
   * "who am I" RPC exists in Phase 1). Resolves the currently authenticated
   * identity (AuthApi.getUser()) against admin_members: null when that
   * identity isn't an admin member at all (an app user). */
  adminMe(): Promise<AdminSession | null>;

  dashboardMetrics(): Promise<DashboardMetrics>;
  versionDistribution(): Promise<VersionDistributionRow[]>;
  listReleases(limit?: number, offset?: number): Promise<PagedResult<ReleaseListRow>>;
  listAppUsers(search?: string, limit?: number, offset?: number): Promise<PagedResult<AppUserRow>>;
  exportAppUsers(): Promise<AppUserRow[]>;
  listTeam(): Promise<TeamListResponse>;

  createRelease(input: CreateReleaseInput): Promise<CreateReleaseResult>;
  /** The direct-to-storage upload step (real backend: signed PUT to R2).
   * Takes a progress callback since this is the one step slow enough to
   * need one (Section 7.4). Phase 4 (A4): the real UI calls this from the
   * BROWSER directly (uploadApkDirectly, not through this server-only
   * interface) — kept here so a server-side caller still has a working,
   * interface-complete option, without XHR-grade progress (see
   * SupabaseAdminBackend's own comment on this method). */
  uploadReleaseApk(uploadUrl: string, file: Blob, onProgress?: (sentBytes: number, totalBytes: number) => void, signal?: AbortSignal): Promise<void>;
  publishRelease(releaseId: string): Promise<ReleaseRecord>;
  setReleaseArchived(releaseId: string, archived: boolean): Promise<ReleaseRecord>;
  /** Phase 4 (A2) — re-issues a fresh presigned upload URL for a still-draft
   * release whose upload previously failed, without burning its
   * version_code. Only the admin who created the draft may call this. */
  reissueUploadUrl(releaseId: string, apkSizeBytes: number): Promise<{ release: Pick<ReleaseRecord, "id" | "apk_object_key">; uploadUrl: string }>;
  /** Phase 4 (A2) — discards a still-draft release outright, freeing its
   * version_code for reuse. The creating admin or any super admin may call
   * this; any other release state is rejected. */
  discardDraft(releaseId: string): Promise<void>;

  createInvite(input: InviteInput): Promise<InviteRecord>;
  resendInvite(inviteId: string): Promise<void>;
  revokeInvite(inviteId: string): Promise<void>;
  updateMember(targetUserId: string, action: MemberUpdateAction, newRole?: AdminRole): Promise<TeamListResponse["members"][number]>;

  /** admin_touch() — throttled server-side to once per 5 minutes per admin
   * (Section 8); called on portal navigation. */
  touch(): Promise<void>;
}
