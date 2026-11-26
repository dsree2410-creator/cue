import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { AuthError, type Session } from "@/services/contracts/auth.ts";
import type { SessionStorage } from "@/services/contracts/device.ts";

const mockGetSession = jest.fn();
const mockSetSession = jest.fn();
let mockRefreshListener: ((session: unknown) => void) | null = null;

jest.mock("./supabaseClient.ts", () => ({
  supabaseClient: () => ({ auth: { getSession: () => mockGetSession(), setSession: (...a: unknown[]) => mockSetSession(...a) } }),
  onTokensRefreshed: (l: (session: unknown) => void) => {
    mockRefreshListener = l;
    return () => undefined;
  },
}));

const saved: Session = { userId: "user-1", email: "a@b.com", fullName: "Asha", accessToken: "old-access", refreshToken: "old-refresh", keepSignedIn: true };
const live = { user: { id: "user-1", email: "a@b.com" }, access_token: "new-access", refresh_token: "new-refresh" };

function memoryStorage(initial: Session | null): SessionStorage & { value: Session | null } {
  return {
    value: initial,
    async save(s) {
      this.value = s;
    },
    async load() {
      return this.value;
    },
    async clear() {
      this.value = null;
    },
  };
}

// Fresh module state (storage, listeners) per test.
function load() {
  let mod!: typeof import("./savedLogin.ts");
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- a fresh copy of the module per test
    mod = require("./savedLogin.ts");
  });
  return mod;
}

beforeEach(() => {
  mockGetSession.mockReset();
  mockSetSession.mockReset();
  mockRefreshListener = null;
});

describe("currentUserId", () => {
  it("uses the client's own login when it has one", async () => {
    const { connectSavedLogin, currentUserId } = load();
    connectSavedLogin(memoryStorage(saved));
    mockGetSession.mockResolvedValue({ data: { session: live }, error: null });
    await expect(currentUserId()).resolves.toBe("user-1");
    expect(mockSetSession).not.toHaveBeenCalled();
  });

  it("loads the saved login when the client lost it (e.g. no signal at launch)", async () => {
    const { connectSavedLogin, currentUserId } = load();
    connectSavedLogin(memoryStorage(saved));
    mockGetSession.mockResolvedValueOnce({ data: { session: null }, error: null }).mockResolvedValue({ data: { session: live }, error: null });
    mockSetSession.mockResolvedValue({ data: { session: live }, error: null });
    await expect(currentUserId()).resolves.toBe("user-1");
    expect(mockSetSession).toHaveBeenCalledWith({ access_token: "old-access", refresh_token: "old-refresh" });
  });

  it("reports a lost login and forgets a saved one the server refuses", async () => {
    const { connectSavedLogin, currentUserId, onSessionLost } = load();
    const storage = memoryStorage(saved);
    connectSavedLogin(storage);
    const lost = jest.fn();
    onSessionLost(lost);
    mockGetSession.mockResolvedValue({ data: { session: null }, error: null });
    mockSetSession.mockResolvedValue({ data: { session: null }, error: new AuthApiError("Invalid Refresh Token: Already Used", 400, "refresh_token_already_used") });
    await expect(currentUserId()).rejects.toThrow("No active session.");
    expect(lost).toHaveBeenCalledTimes(1);
    expect(storage.value).toBeNull();
  });

  it("with no signal, keeps the saved login and does not report it lost", async () => {
    const { connectSavedLogin, currentUserId, onSessionLost } = load();
    const storage = memoryStorage(saved);
    connectSavedLogin(storage);
    const lost = jest.fn();
    onSessionLost(lost);
    mockGetSession.mockResolvedValue({ data: { session: null }, error: null });
    mockSetSession.mockResolvedValue({ data: { session: null }, error: new AuthRetryableFetchError("Failed to fetch", 0) });
    const error = await currentUserId().catch((e: unknown) => e);
    // (isolateModules loads its own copy of the AuthError class, so match by name.)
    expect((error as AuthError).name).toBe("AuthError");
    expect((error as AuthError).code).toBe("network");
    expect(lost).not.toHaveBeenCalled();
    expect(storage.value).toEqual(saved);
  });

  it("reports a lost login when nothing is saved (a sign-in without Keep me signed in)", async () => {
    const { connectSavedLogin, currentUserId, onSessionLost } = load();
    connectSavedLogin(memoryStorage(null));
    const lost = jest.fn();
    onSessionLost(lost);
    mockGetSession.mockResolvedValue({ data: { session: null }, error: null });
    await expect(currentUserId()).rejects.toThrow("No active session.");
    expect(lost).toHaveBeenCalledTimes(1);
  });
});

describe("refreshed tokens", () => {
  it("are written back to the saved login, so the next launch doesn't reuse a spent refresh token", async () => {
    const { connectSavedLogin } = load();
    const storage = memoryStorage(saved);
    connectSavedLogin(storage);
    mockRefreshListener!(live);
    await new Promise<void>((r) => setImmediate(r));
    expect(storage.value).toEqual({ ...saved, accessToken: "new-access", refreshToken: "new-refresh" });
  });

  it("are not saved when the user didn't keep the login, or it's another account", async () => {
    const { connectSavedLogin } = load();
    const none = memoryStorage(null);
    connectSavedLogin(none);
    mockRefreshListener!(live);
    await new Promise<void>((r) => setImmediate(r));
    expect(none.value).toBeNull();

    const other = memoryStorage({ ...saved, userId: "user-2" });
    connectSavedLogin(other);
    mockRefreshListener!(live);
    await new Promise<void>((r) => setImmediate(r));
    expect(other.value?.refreshToken).toBe("old-refresh");
  });
});
