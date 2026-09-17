import { beforeEach, describe, expect, it, vi } from "vitest";
import { __mockBackend } from "@/lib/api";
import { MOCK_PASSWORD } from "@/lib/api/mock/fixtures";

const revalidatePathSpy = vi.fn();

vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => revalidatePathSpy(path),
}));

const { setReleaseArchivedAction } = await import("./actions");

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
