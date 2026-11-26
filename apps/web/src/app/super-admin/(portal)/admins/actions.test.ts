import { beforeEach, describe, expect, it, vi } from "vitest";
import { MOCK_PASSWORD } from "@/lib/api/mock/fixtures";

const revalidatePathSpy = vi.fn();

vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => revalidatePathSpy(path),
}));

// Phase 4 (A3): adminApi is the real Supabase-backed implementation now —
// this file's whole point is exercising real authorization/business-rule
// outcomes (already-open invites, non-super-admin rejection, ...), which a
// real, stateful backend is a better fit for than hand-crafted per-call
// mocks. Injects a fresh MockAdminBackend in its place for this file only.
vi.mock("@/lib/api", async () => {
  const { MockAdminBackend } = await import("@/lib/api/mock/backend");
  const contracts = await import("@/lib/api/contracts");
  const backend = new MockAdminBackend();
  return { adminApi: backend, authApi: backend, publicApi: backend, __mockBackend: backend, ...contracts };
});

const { createInviteAction, resendInviteAction, updateMemberAction } = await import("./actions");
const { __mockBackend } = (await import("@/lib/api")) as unknown as {
  __mockBackend: import("@/lib/api/mock/backend").MockAdminBackend;
};

function inviteFormData(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  return fd;
}

beforeEach(async () => {
  __mockBackend.__reset();
  revalidatePathSpy.mockClear();
  await __mockBackend.signInWithPassword("amara@cue.app", MOCK_PASSWORD);
});

describe("createInviteAction", () => {
  it("creates an invite and revalidates the admins page", async () => {
    const result = await createInviteAction({}, inviteFormData({ fullName: "New Person", email: "new@cue.app", role: "admin", sendInviteNow: "on" }));

    expect(result).toEqual({ success: true });
    expect(revalidatePathSpy).toHaveBeenCalledWith("/super-admin/admins");

    const team = await __mockBackend.listTeam();
    expect(team.open_invites.some((i) => i.email === "new@cue.app")).toBe(true);
  });

  it("errors for an invalid email, before calling the backend", async () => {
    const result = await createInviteAction({}, inviteFormData({ fullName: "New Person", email: "not-an-email", role: "admin", sendInviteNow: "on" }));
    expect(result.error).toBeTruthy();
  });

  it("returns the backend's error for an email that already has an open invite", async () => {
    const result = await createInviteAction({}, inviteFormData({ fullName: "Nadia Perera", email: "nadia@cue.app", role: "admin", sendInviteNow: "on" }));
    expect(result.error).toBeTruthy();
  });

  it("propagates authorization failure for a non-super-admin", async () => {
    await __mockBackend.signInWithPassword("dilan@cue.app", MOCK_PASSWORD);
    const result = await createInviteAction({}, inviteFormData({ fullName: "New Person", email: "new2@cue.app", role: "admin", sendInviteNow: "on" }));
    expect(result.error).toMatch(/super admin/i);
  });
});

describe("resendInviteAction", () => {
  it("resends and revalidates", async () => {
    const team = await __mockBackend.listTeam();
    const invite = team.open_invites[0];

    const result = await resendInviteAction(invite.id);

    expect(result.error).toBeUndefined();
    expect(revalidatePathSpy).toHaveBeenCalledWith("/super-admin/admins");
  });

  it("errors for an unknown invite id", async () => {
    const result = await resendInviteAction("not-a-real-invite");
    expect(result.error).toBeTruthy();
  });

  it("propagates authorization failure for a non-super-admin (crafted request bypassing the hidden UI button)", async () => {
    const team = await __mockBackend.listTeam();
    const invite = team.open_invites[0];
    await __mockBackend.signInWithPassword("dilan@cue.app", MOCK_PASSWORD);

    const result = await resendInviteAction(invite.id);

    expect(result.error).toMatch(/super admin/i);
  });
});

describe("updateMemberAction", () => {
  it("suspends an admin and revalidates", async () => {
    const team = await __mockBackend.listTeam();
    const target = team.members.find((m) => m.email === "shani@cue.app")!;

    const result = await updateMemberAction(target.user_id, "suspend");

    expect(result.error).toBeUndefined();
    expect(revalidatePathSpy).toHaveBeenCalledWith("/super-admin/admins");
    const after = await __mockBackend.listTeam();
    expect(after.members.find((m) => m.user_id === target.user_id)!.status).toBe("suspended");
  });

  it("returns the backend's error for a super admin suspending themselves", async () => {
    const team = await __mockBackend.listTeam();
    const self = team.members.find((m) => m.email === "amara@cue.app")!;

    const result = await updateMemberAction(self.user_id, "suspend");

    expect(result.error).toBeTruthy();
  });

  it("propagates authorization failure for a non-super-admin (crafted request bypassing the hidden UI action)", async () => {
    const team = await __mockBackend.listTeam();
    const target = team.members.find((m) => m.email === "shani@cue.app")!;
    await __mockBackend.signInWithPassword("dilan@cue.app", MOCK_PASSWORD);

    const result = await updateMemberAction(target.user_id, "suspend");

    expect(result.error).toMatch(/super admin/i);
  });
});
