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

const { setReleaseArchivedAction, createAndPublishReleaseAction } = await import("./actions");
const { __mockBackend } = (await import("@/lib/api")) as unknown as {
  __mockBackend: import("@/lib/api/mock/backend").MockAdminBackend;
};

function releaseFormData(fields: Record<string, string>, file?: File): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  if (file) fd.set("apk", file);
  return fd;
}

function fakeApk(name = "cue-2.5.0-250.apk", size = 1000): File {
  return new File([new Uint8Array(size)], name, { type: "application/vnd.android.package-archive" });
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

describe("createAndPublishReleaseAction", () => {
  it("errors when no file was chosen", async () => {
    const result = await createAndPublishReleaseAction(
      {},
      releaseFormData({ versionName: "2.5.0", versionCode: "250", releaseNotes: "Notes.", isMandatory: "on" }),
    );
    expect(result.error).toBeTruthy();
    expect(result.success).toBeUndefined();
  });

  it("errors for a version name that isn't semver-shaped, before ever calling the backend", async () => {
    const result = await createAndPublishReleaseAction(
      {},
      releaseFormData({ versionName: "v2", versionCode: "250", releaseNotes: "Notes.", isMandatory: "on" }, fakeApk()),
    );
    expect(result.error).toBeTruthy();

    const { rows } = await __mockBackend.listReleases(50, 0);
    expect(rows.some((r) => r.version_code === 250)).toBe(false);
  });

  it("creates, uploads, and publishes a release in one call, then revalidates", async () => {
    const result = await createAndPublishReleaseAction(
      {},
      releaseFormData({ versionName: "2.5.0", versionCode: "250", releaseNotes: "Notes.", isMandatory: "on" }, fakeApk()),
    );

    expect(result).toEqual({ success: true });
    expect(revalidatePathSpy).toHaveBeenCalledWith("/super-admin/releases");
    expect(revalidatePathSpy).toHaveBeenCalledWith("/"); // revalidateReleaseDownload

    const { rows } = await __mockBackend.listReleases(50, 0);
    const created = rows.find((r) => r.version_code === 250)!;
    expect(created).toMatchObject({ version_name: "2.5.0", display_status: "live", is_mandatory: true });
    expect(created.state).toBe("published");
  });

  it("returns the backend's error for a version_code that already exists", async () => {
    const result = await createAndPublishReleaseAction(
      {},
      releaseFormData({ versionName: "9.0.0", versionCode: "240", releaseNotes: "Notes.", isMandatory: "on" }, fakeApk()),
    );
    expect(result.error).toBeTruthy();
  });
});
