import { beforeEach, describe, expect, it, vi } from "vitest";
import { MOCK_PASSWORD } from "@/lib/api/mock/fixtures";

const revalidatePathSpy = vi.fn();

vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => revalidatePathSpy(path),
}));

// Phase 4 (A3): adminApi is the real Supabase-backed implementation now —
// see admins/actions.test.ts's own comment for why this file injects a
// fresh MockAdminBackend in its place rather than mocking each call.
vi.mock("@/lib/api", async () => {
  const { MockAdminBackend } = await import("@/lib/api/mock/backend");
  const contracts = await import("@/lib/api/contracts");
  const backend = new MockAdminBackend();
  return { adminApi: backend, authApi: backend, publicApi: backend, __mockBackend: backend, ...contracts };
});

const { setReleaseArchivedAction, createReleaseDraftAction, publishReleaseAction, reissueUploadUrlAction, discardDraftAction } = await import("./actions");
const { __mockBackend } = (await import("@/lib/api")) as unknown as {
  __mockBackend: import("@/lib/api/mock/backend").MockAdminBackend;
};

function draftInput(overrides: Partial<Parameters<typeof createReleaseDraftAction>[0]> = {}) {
  return {
    versionName: "2.5.0",
    versionCode: 250,
    releaseNotes: "Notes.",
    isMandatory: true,
    apkFileName: "cue-2.5.0-250.apk",
    apkSizeBytes: 1000,
    ...overrides,
  };
}

beforeEach(async () => {
  __mockBackend.__reset();
  revalidatePathSpy.mockClear();
  await __mockBackend.signInWithPassword("amara@cue.app", MOCK_PASSWORD);
});

describe("setReleaseArchivedAction", () => {
  it("archives a published release and revalidates the dependent pages", async () => {
    const { rows } = await __mockBackend.listReleases(50, 0);
    const live = rows.find((r) => r.display_status === "live")!;

    const result = await setReleaseArchivedAction(live.id, true);

    expect(result.error).toBeUndefined();
    expect(revalidatePathSpy).toHaveBeenCalledWith("/super-admin/releases");
    expect(revalidatePathSpy).toHaveBeenCalledWith("/super-admin/recent-releases");
    expect(revalidatePathSpy).toHaveBeenCalledWith("/super-admin/dashboard");
    expect(revalidatePathSpy).toHaveBeenCalledWith("/"); // revalidateReleaseDownload

    const after = await __mockBackend.listReleases(50, 0);
    expect(after.rows.find((r) => r.id === live.id)!.display_status).toBe("archived");
  });

  it("returns the backend's error without throwing (e.g. archiving a draft)", async () => {
    const { release } = await __mockBackend.createRelease({
      versionName: "9.9.9",
      versionCode: 999,
      releaseNotes: "x",
      isMandatory: false,
      apkFileName: "cue-9.9.9-999.apk",
      apkSizeBytes: 1000,
    });

    const result = await setReleaseArchivedAction(release.id, true);

    expect(result.error).toBeTruthy();
    expect(revalidatePathSpy).not.toHaveBeenCalled();
  });

  it("propagates authorization failure for a non-super-admin (server enforces regardless of what's rendered)", async () => {
    await __mockBackend.signInWithPassword("dilan@cue.app", MOCK_PASSWORD); // admin, not super_admin
    const { rows } = await __mockBackend.listReleases(50, 0);
    const live = rows.find((r) => r.display_status === "live")!;

    const result = await setReleaseArchivedAction(live.id, true);

    expect(result.error).toMatch(/super admin/i);
  });
});

describe("createReleaseDraftAction (Phase 4, A4 step 1/3)", () => {
  it("errors for a version name that isn't semver-shaped, before ever calling the backend", async () => {
    const result = await createReleaseDraftAction(draftInput({ versionName: "v2" }));
    expect(result.error).toBeTruthy();
    expect(result.release).toBeUndefined();

    const { rows } = await __mockBackend.listReleases(50, 0);
    expect(rows.some((r) => r.version_code === 250)).toBe(false);
  });

  it("creates a draft and returns an upload URL, without publishing it", async () => {
    const result = await createReleaseDraftAction(draftInput());

    expect(result.error).toBeUndefined();
    expect(result.release).toMatchObject({ version_name: "2.5.0", version_code: 250 });
    expect(result.uploadUrl).toBeTruthy();

    const { rows } = await __mockBackend.listReleases(50, 0);
    const created = rows.find((r) => r.version_code === 250)!;
    expect(created.state).toBe("draft");
  });

  it("returns the backend's error for a version_code that already exists", async () => {
    const result = await createReleaseDraftAction(draftInput({ versionName: "9.0.0", versionCode: 240 }));
    expect(result.error).toBeTruthy();
  });
});

describe("publishReleaseAction (Phase 4, A4 step 3/3)", () => {
  it("publishes once the browser's direct upload has completed, then revalidates", async () => {
    const draft = await createReleaseDraftAction(draftInput());
    // Simulates what uploadApkDirectly() does from the browser — this
    // Server Action test has no real browser/XHR to exercise that with.
    await __mockBackend.uploadReleaseApk(draft.uploadUrl!, new Blob([new Uint8Array(1000)]));

    const result = await publishReleaseAction(draft.release!.id);

    expect(result).toEqual({ success: true });
    expect(revalidatePathSpy).toHaveBeenCalledWith("/super-admin/releases");
    expect(revalidatePathSpy).toHaveBeenCalledWith("/"); // revalidateReleaseDownload

    const { rows } = await __mockBackend.listReleases(50, 0);
    expect(rows.find((r) => r.version_code === 250)).toMatchObject({ display_status: "live", state: "published" });
  });

  it("returns the backend's error when the upload never happened", async () => {
    const draft = await createReleaseDraftAction(draftInput());
    const result = await publishReleaseAction(draft.release!.id);
    expect(result.error).toBeTruthy();
  });
});

describe("reissueUploadUrlAction / discardDraftAction (Phase 4, A2)", () => {
  it("re-issues an upload URL for the same draft after a failed upload", async () => {
    const draft = await createReleaseDraftAction(draftInput());
    const reissued = await reissueUploadUrlAction(draft.release!.id, 2000);
    expect(reissued.error).toBeUndefined();
    expect(reissued.uploadUrl).toBeTruthy();
  });

  it("discards a stuck draft, freeing its version_code, and revalidates", async () => {
    const draft = await createReleaseDraftAction(draftInput());
    const result = await discardDraftAction(draft.release!.id);
    expect(result).toEqual({ success: true });
    expect(revalidatePathSpy).toHaveBeenCalledWith("/super-admin/releases");

    const { rows } = await __mockBackend.listReleases(50, 0);
    expect(rows.some((r) => r.version_code === 250)).toBe(false);
  });
});
