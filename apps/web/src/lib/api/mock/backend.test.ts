import { beforeEach, describe, expect, it } from "vitest";
import { MockAdminBackend } from "./backend";
import { ApiError } from "../contracts";
import { MOCK_PASSWORD } from "./fixtures";

let backend: MockAdminBackend;

async function signIn(email: string) {
  return backend.signInWithPassword(email, MOCK_PASSWORD);
}

async function teamMemberId(email: string): Promise<string> {
  const team = await backend.listTeam();
  const member = team.members.find((m) => m.email === email);
  if (!member) throw new Error(`no seeded member ${email}`);
  return member.user_id;
}

beforeEach(() => {
  backend = new MockAdminBackend();
});

describe("auth", () => {
  it("signs in an admin with the shared dev password", async () => {
    const identity = await signIn("amara@cue.app");
    expect(identity.email).toBe("amara@cue.app");
    expect(await backend.getUser()).toEqual(identity);
  });

  it("rejects the wrong password without revealing whether the account exists", async () => {
    await expect(backend.signInWithPassword("amara@cue.app", "wrong")).rejects.toMatchObject({ code: "invalid_credentials" });
    await expect(backend.signInWithPassword("nobody@cue.app", MOCK_PASSWORD)).rejects.toMatchObject({ code: "invalid_credentials" });
  });

  it("signs in an app user too (auth itself knows nothing about admin_members)", async () => {
    const identity = await signIn("tharindu.j@gmail.com");
    expect(identity.email).toBe("tharindu.j@gmail.com");
  });

  it("clears the session on signOut", async () => {
    await signIn("amara@cue.app");
    await backend.signOut();
    expect(await backend.getUser()).toBeNull();
  });
});

describe("restoreSession (server-verified session cookie restore)", () => {
  it("restores a session for a userId that still names a real admin", async () => {
    const identity = await signIn("amara@cue.app");
    await backend.signOut();
    expect(await backend.getUser()).toBeNull();

    const restored = await backend.restoreSession(identity.userId);
    expect(restored).toEqual(identity);
    expect(await backend.getUser()).toEqual(identity);
  });

  it("restores a session for an app user too", async () => {
    const identity = await signIn("tharindu.j@gmail.com");
    const restored = await backend.restoreSession(identity.userId);
    expect(restored).toEqual(identity);
  });

  it("returns null for a userId that names no real account", async () => {
    expect(await backend.restoreSession("not-a-real-user-id")).toBeNull();
    expect(await backend.getUser()).toBeNull();
  });
});

describe("adminMe", () => {
  it("is null when signed out", async () => {
    expect(await backend.adminMe()).toBeNull();
  });

  it("is null for a signed-in app user (not an admin member at all)", async () => {
    await signIn("tharindu.j@gmail.com");
    expect(await backend.adminMe()).toBeNull();
  });

  it("returns the session for an active admin", async () => {
    await signIn("amara@cue.app");
    await expect(backend.adminMe()).resolves.toMatchObject({ email: "amara@cue.app", role: "super_admin", status: "active" });
  });

  it("still resolves (with status=suspended) for a suspended admin — the gate decides what to do with that", async () => {
    await signIn("hasini@cue.app");
    await expect(backend.adminMe()).resolves.toMatchObject({ email: "hasini@cue.app", status: "suspended" });
  });
});

describe("dashboardMetrics", () => {
  it("is forbidden when not signed in", async () => {
    await expect(backend.dashboardMetrics()).rejects.toBeInstanceOf(ApiError);
  });

  it("is forbidden for a signed-in app user", async () => {
    await signIn("tharindu.j@gmail.com");
    await expect(backend.dashboardMetrics()).rejects.toMatchObject({ code: "forbidden" });
  });

  it("is forbidden for a suspended admin", async () => {
    await signIn("hasini@cue.app");
    await expect(backend.dashboardMetrics()).rejects.toMatchObject({ code: "forbidden" });
  });

  it("reports 2.4.0 (240) as the current release, matching seed.sql", async () => {
    await signIn("amara@cue.app");
    const metrics = await backend.dashboardMetrics();
    expect(metrics.current_release).toMatchObject({ version_name: "2.4.0", version_code: 240 });
    expect(metrics.downloads.total).toBeGreaterThan(0);
    expect(typeof metrics.active_users.monthly.current).toBe("number");
  });
});

describe("versionDistribution", () => {
  it("returns rows that sum to the same population dashboardMetrics saw active this month", async () => {
    await signIn("amara@cue.app");
    const rows = await backend.versionDistribution();
    const total = rows.reduce((sum, r) => sum + r.user_count, 0);
    const metrics = await backend.dashboardMetrics();
    expect(total).toBe(metrics.active_users.monthly.current);
  });
});

describe("listReleases", () => {
  it("derives display_status: exactly one live, drafts/archived unaffected by publish order", async () => {
    await signIn("amara@cue.app");
    const { rows, totalCount } = await backend.listReleases(20, 0);
    expect(totalCount).toBe(6);
    const live = rows.filter((r) => r.display_status === "live");
    expect(live).toHaveLength(1);
    expect(live[0]?.version_code).toBe(240);
    expect(rows.find((r) => r.version_code === 231)?.display_status).toBe("superseded");
    expect(rows.find((r) => r.version_code === 201)?.display_status).toBe("archived");
  });

  it("paginates with limit/offset", async () => {
    await signIn("amara@cue.app");
    const page1 = await backend.listReleases(2, 0);
    const page2 = await backend.listReleases(2, 2);
    expect(page1.rows).toHaveLength(2);
    expect(page1.rows.map((r) => r.id)).not.toEqual(page2.rows.map((r) => r.id));
    expect(page1.totalCount).toBe(page2.totalCount);
  });
});

describe("listAppUsers", () => {
  it("returns everyone when there's no search term", async () => {
    await signIn("amara@cue.app");
    const { rows, totalCount } = await backend.listAppUsers();
    expect(totalCount).toBe(8);
    expect(rows.length).toBeGreaterThan(0);
  });

  it("filters by name or email, case-insensitively", async () => {
    await signIn("amara@cue.app");
    const byName = await backend.listAppUsers("tharindu");
    expect(byName.totalCount).toBe(1);
    expect(byName.rows[0]?.email).toBe("tharindu.j@gmail.com");

    const byEmail = await backend.listAppUsers("OUTLOOK.COM");
    expect(byEmail.totalCount).toBe(1);
    expect(byEmail.rows[0]?.full_name).toBe("Menaka Gunawardena");
  });

  it("reports no matches for a nonsense search", async () => {
    await signIn("amara@cue.app");
    expect((await backend.listAppUsers("zzz-no-match")).totalCount).toBe(0);
  });
});

describe("exportAppUsers", () => {
  it("is Super admin only", async () => {
    await signIn("shani@cue.app"); // admin, not super_admin
    await expect(backend.exportAppUsers()).rejects.toMatchObject({ code: "forbidden" });
  });

  it("succeeds for a super admin and writes an audit row", async () => {
    await signIn("amara@cue.app");
    const rows = await backend.exportAppUsers();
    expect(rows).toHaveLength(8);
    expect(backend.__getAuditLog().some((a) => a.action === "users.exported")).toBe(true);
  });
});

describe("listTeam", () => {
  it("reports members, open invites, and role counts matching seed.sql", async () => {
    await signIn("amara@cue.app");
    const team = await backend.listTeam();
    expect(team.members).toHaveLength(5);
    expect(team.open_invites).toHaveLength(1);
    expect(team.open_invites[0]?.email).toBe("nadia@cue.app");
    expect(team.counts).toEqual({ super_admins: 2, admins: 2, pending_invites: 1 });
  });
});

describe("createRelease / uploadReleaseApk / publishRelease", () => {
  it("rejects a version_code that doesn't exceed every existing one", async () => {
    await signIn("amara@cue.app");
    await expect(backend.createRelease({ versionName: "2.5.0", versionCode: 100, releaseNotes: "x", isMandatory: false, apkFileName: "cue-2.5.0-100.apk", apkSizeBytes: 1000 })).rejects.toMatchObject({
      code: "invalid_input",
    });
  });

  it("rejects a duplicate version_name", async () => {
    await signIn("amara@cue.app");
    await expect(backend.createRelease({ versionName: "2.4.0", versionCode: 250, releaseNotes: "x", isMandatory: false, apkFileName: "cue-2.4.0-250.apk", apkSizeBytes: 1000 })).rejects.toMatchObject({
      code: "invalid_input",
    });
  });

  it("blocks publish until the upload step has completed", async () => {
    await signIn("amara@cue.app");
    const { release, uploadUrl } = await backend.createRelease({ versionName: "2.5.0", versionCode: 250, releaseNotes: "Notes.", isMandatory: false, apkFileName: "cue-2.5.0-250.apk", apkSizeBytes: 2048 });

    await expect(backend.publishRelease(release.id)).rejects.toMatchObject({ code: "upload_missing" });

    await backend.uploadReleaseApk(uploadUrl, new Blob([new Uint8Array(2048)]));
    const published = await backend.publishRelease(release.id);
    expect(published.state).toBe("published");
    expect(published.apk_sha256).toMatch(/^[0-9a-f]{64}$/);

    const { rows } = await backend.listReleases();
    expect(rows.find((r) => r.version_code === 250)?.display_status).toBe("live");
  });

  it("reports upload progress and supports cancellation", async () => {
    await signIn("amara@cue.app");
    const { uploadUrl } = await backend.createRelease({ versionName: "2.6.0", versionCode: 260, releaseNotes: "Notes.", isMandatory: false, apkFileName: "cue-2.6.0-260.apk", apkSizeBytes: 1000 });

    const progressCalls: number[] = [];
    await backend.uploadReleaseApk(uploadUrl, new Blob([new Uint8Array(1000)]), (sent) => progressCalls.push(sent));
    expect(progressCalls.at(-1)).toBe(1000);

    const controller = new AbortController();
    controller.abort();
    const { uploadUrl: secondUrl } = await backend.createRelease({ versionName: "2.7.0", versionCode: 270, releaseNotes: "Notes.", isMandatory: false, apkFileName: "cue-2.7.0-270.apk", apkSizeBytes: 1000 });
    await expect(backend.uploadReleaseApk(secondUrl, new Blob([new Uint8Array(1000)]), undefined, controller.signal)).rejects.toMatchObject({ code: "cancelled" });
  });

  it("rejects publishing a release that isn't a draft", async () => {
    await signIn("amara@cue.app");
    const { rows } = await backend.listReleases();
    const alreadyPublished = rows.find((r) => r.state === "published")!;
    await expect(backend.publishRelease(alreadyPublished.id)).rejects.toMatchObject({ code: "invalid_state" });
  });
});

describe("reissueUploadUrl / discardDraft (Phase 4, A2 draft recovery)", () => {
  it("only the creating admin can re-issue their own draft's upload URL", async () => {
    await signIn("amara@cue.app");
    const { release } = await backend.createRelease({ versionName: "9.0.0", versionCode: 900, releaseNotes: "x", isMandatory: false, apkFileName: "cue-9.0.0-900.apk", apkSizeBytes: 1000 });

    await signIn("dilan@cue.app");
    await expect(backend.reissueUploadUrl(release.id, 2000)).rejects.toMatchObject({ code: "forbidden" });

    await signIn("amara@cue.app");
    const { uploadUrl } = await backend.reissueUploadUrl(release.id, 2000);
    expect(uploadUrl).toContain(encodeURIComponent(release.apk_object_key));
  });

  it("cannot re-issue a URL for a release that isn't a draft", async () => {
    await signIn("amara@cue.app");
    const { rows } = await backend.listReleases();
    const published = rows.find((r) => r.state === "published")!;
    await expect(backend.reissueUploadUrl(published.id, 1000)).rejects.toMatchObject({ code: "invalid_state" });
  });

  it("a different admin cannot discard someone else's draft, but a super admin can", async () => {
    await signIn("shani@cue.app"); // admin
    const { release } = await backend.createRelease({ versionName: "9.1.0", versionCode: 901, releaseNotes: "x", isMandatory: false, apkFileName: "cue-9.1.0-901.apk", apkSizeBytes: 1000 });

    await signIn("dilan@cue.app"); // a different admin
    await expect(backend.discardDraft(release.id)).rejects.toMatchObject({ code: "forbidden" });

    await signIn("amara@cue.app"); // super admin
    await expect(backend.discardDraft(release.id)).resolves.toBeUndefined();

    await expect(backend.reissueUploadUrl(release.id, 1000)).rejects.toMatchObject({ code: "not_found" });
  });

  it("discarding frees the version_code for reuse", async () => {
    await signIn("amara@cue.app");
    const { release } = await backend.createRelease({ versionName: "9.2.0", versionCode: 902, releaseNotes: "x", isMandatory: false, apkFileName: "cue-9.2.0-902.apk", apkSizeBytes: 1000 });
    await backend.discardDraft(release.id);

    await expect(
      backend.createRelease({ versionName: "9.2.1", versionCode: 902, releaseNotes: "retry", isMandatory: false, apkFileName: "cue-9.2.1-902.apk", apkSizeBytes: 1000 }),
    ).resolves.toMatchObject({ release: { version_code: 902 } });
  });

  it("cannot discard a published release", async () => {
    await signIn("amara@cue.app");
    const { rows } = await backend.listReleases();
    const published = rows.find((r) => r.state === "published")!;
    await expect(backend.discardDraft(published.id)).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("setReleaseArchived", () => {
  it("is Super admin only", async () => {
    await signIn("shani@cue.app");
    const { rows } = await backend.listReleases();
    const live = rows.find((r) => r.display_status === "live")!;
    await expect(backend.setReleaseArchived(live.id, true)).rejects.toMatchObject({ code: "forbidden" });
  });

  it("archiving the live release promotes the next-highest published release to live", async () => {
    await signIn("amara@cue.app");
    const before = await backend.listReleases();
    const live = before.rows.find((r) => r.display_status === "live")!;
    expect(live.version_code).toBe(240);

    await backend.setReleaseArchived(live.id, true);

    const after = await backend.listReleases();
    expect(after.rows.find((r) => r.id === live.id)?.display_status).toBe("archived");
    expect(after.rows.find((r) => r.version_code === 231)?.display_status).toBe("live");

    await backend.setReleaseArchived(live.id, false);
    const restored = await backend.listReleases();
    expect(restored.rows.find((r) => r.id === live.id)?.display_status).toBe("live");
  });

  it("rejects archiving a release that isn't currently published", async () => {
    await signIn("amara@cue.app");
    const { rows } = await backend.listReleases();
    const draftOrArchived = rows.find((r) => r.state === "archived")!;
    await expect(backend.setReleaseArchived(draftOrArchived.id, true)).rejects.toMatchObject({ code: "invalid_state" });
  });
});

describe("invites", () => {
  it("create/resend/revoke are Super admin only", async () => {
    await signIn("shani@cue.app");
    await expect(backend.createInvite({ fullName: "X", email: "x@cue.app", role: "admin", sendInviteNow: true })).rejects.toMatchObject({ code: "forbidden" });
  });

  it("rejects an email that already belongs to an app account", async () => {
    await signIn("amara@cue.app");
    await expect(backend.createInvite({ fullName: "X", email: "tharindu.j@gmail.com", role: "admin", sendInviteNow: true })).rejects.toMatchObject({ code: "email_in_use" });
  });

  it("rejects a second open invite for the same email", async () => {
    await signIn("amara@cue.app");
    await expect(backend.createInvite({ fullName: "Nadia Perera", email: "nadia@cue.app", role: "admin", sendInviteNow: true })).rejects.toMatchObject({ code: "invite_already_open" });
  });

  it("creates, resends (rotating the token), and accepting logs the new admin in", async () => {
    await signIn("amara@cue.app");
    const invite = await backend.createInvite({ fullName: "New Admin", email: "new.admin@cue.app", role: "admin", sendInviteNow: true });
    const firstToken = backend.__getInviteToken(invite.id);

    await backend.resendInvite(invite.id);
    const secondToken = backend.__getInviteToken(invite.id);
    expect(secondToken).not.toBe(firstToken);

    await backend.signOut();
    await backend.acceptInvite(secondToken!, "AcceptedPassword1");
    await signIn("new.admin@cue.app");
    await expect(backend.adminMe()).resolves.toMatchObject({ email: "new.admin@cue.app", role: "admin", status: "active" });
  });

  it("rejects an invalid or already-used token", async () => {
    await expect(backend.acceptInvite("not-a-real-token", "Password1")).rejects.toMatchObject({ code: "invalid_invite" });
  });

  it("revoke removes the invite from the open list", async () => {
    await signIn("amara@cue.app");
    const invite = await backend.createInvite({ fullName: "X", email: "revoke.me@cue.app", role: "admin", sendInviteNow: false });
    await backend.revokeInvite(invite.id);
    const team = await backend.listTeam();
    expect(team.open_invites.some((i) => i.email === "revoke.me@cue.app")).toBe(false);
  });
});

describe("updateMember", () => {
  it("is Super admin only", async () => {
    await signIn("shani@cue.app");
    const dilanId = await teamMemberId("dilan@cue.app");
    await expect(backend.updateMember(dilanId, "suspend")).rejects.toMatchObject({ code: "forbidden" });
  });

  it("a super admin cannot suspend or change_role themselves", async () => {
    await signIn("amara@cue.app");
    const amaraId = await teamMemberId("amara@cue.app");
    await expect(backend.updateMember(amaraId, "suspend")).rejects.toMatchObject({ code: "forbidden" });
    await expect(backend.updateMember(amaraId, "change_role", "admin")).rejects.toMatchObject({ code: "forbidden" });
  });

  it("suspends and restores a regular admin", async () => {
    await signIn("amara@cue.app");
    const shaniId = await teamMemberId("shani@cue.app");
    const suspended = await backend.updateMember(shaniId, "suspend");
    expect(suspended.status).toBe("suspended");
    const restored = await backend.updateMember(shaniId, "restore");
    expect(restored.status).toBe("active");
  });

  it("protects the last active super admin from being suspended or demoted", async () => {
    await signIn("amara@cue.app");
    const ravinId = await teamMemberId("ravin@cue.app");
    const amaraId = await teamMemberId("amara@cue.app");

    await backend.updateMember(ravinId, "suspend");
    // Sign in as Ravin isn't possible now (suspended), so stay as Amara and
    // try to demote herself via change_role instead — still blocked, since
    // she's now the only active super admin.
    await expect(backend.updateMember(amaraId, "change_role", "admin")).rejects.toMatchObject({ code: "forbidden" });
  });

  it("rejects acting on a user who isn't an existing admin member (e.g. an invited-only email)", async () => {
    await signIn("amara@cue.app");
    await expect(backend.updateMember("not-a-real-user-id", "suspend")).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("touch", () => {
  it("is forbidden when not an active admin", async () => {
    await expect(backend.touch()).rejects.toBeInstanceOf(ApiError);
  });

  it("updates the current admin's last_active_at when stale", async () => {
    await signIn("dilan@cue.app");
    const before = (await backend.listTeam()).members.find((m) => m.email === "dilan@cue.app")!.last_active_at;
    await backend.touch();
    const after = (await backend.listTeam()).members.find((m) => m.email === "dilan@cue.app")!.last_active_at;
    expect(after).not.toBe(before);
  });
});

describe("getDownloadUrl (release-download, W18)", () => {
  it("resolves 'latest' to the highest published version_code", async () => {
    const resolution = await backend.getDownloadUrl("latest", "website");
    expect(resolution).toMatchObject({ version_name: "2.4.0", version_code: 240, apk_file_name: "cue-2.4.0-240.apk" });
    expect(resolution!.url).not.toMatch(/^mock:\/\/|apk_object_key|releases\//);
  });

  it("resolves a specific published version_code that isn't the latest", async () => {
    const resolution = await backend.getDownloadUrl(230, "website");
    expect(resolution).toMatchObject({ version_name: "2.3.0", version_code: 230 });
  });

  it("returns null for an archived release (release-download only queries state = published)", async () => {
    await expect(backend.getDownloadUrl(210, "website")).resolves.toBeNull();
  });

  it("returns null for a version_code that was never a real release", async () => {
    await expect(backend.getDownloadUrl(999_999, "website")).resolves.toBeNull();
  });

  it("records a download against the resolved release, visible in dashboard metrics", async () => {
    await signIn("amara@cue.app");
    const before = await backend.dashboardMetrics();
    await backend.getDownloadUrl("latest", "in_app");
    const after = await backend.dashboardMetrics();
    expect(after.downloads.total).toBe(before.downloads.total + 1);
  });
});
