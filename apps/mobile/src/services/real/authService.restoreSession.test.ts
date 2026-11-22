import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { RealAuthService } from "./authService.ts";
import { AuthError, type Session } from "@/services/contracts/auth.ts";

const mockSetSession = jest.fn();
const mockGetUser = jest.fn();

jest.mock("./supabaseClient.ts", () => ({
  supabaseClient: () => ({ auth: { setSession: (...args: unknown[]) => mockSetSession(...args), getUser: () => mockGetUser() } }),
}));

const saved: Session = {
  userId: "user-1",
  email: "asha.kumar@gmail.com",
  fullName: "Asha Kumar",
  accessToken: "access",
  refreshToken: "refresh",
  keepSignedIn: true,
};

beforeEach(() => {
  mockSetSession.mockReset();
  mockGetUser.mockReset();
  mockSetSession.mockResolvedValue({ data: {}, error: null });
});

describe("RealAuthService.restoreSession", () => {
  it("resolves when the tokens load and the server still knows the user", async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
    await expect(new RealAuthService().restoreSession(saved)).resolves.toBeUndefined();
    expect(mockSetSession).toHaveBeenCalledWith({ access_token: "access", refresh_token: "refresh" });
  });

  it("rejects when the server says the user or session is gone, even though the tokens loaded", async () => {
    // setSession succeeds on an unexpired token without asking the server.
    mockGetUser.mockResolvedValue({ data: { user: null }, error: new AuthApiError("User from sub claim in JWT does not exist", 403, "user_not_found") });
    const error = await new RealAuthService().restoreSession(saved).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AuthError);
    expect((error as AuthError).code).not.toBe("network");
  });

  it("rejects with a non-network error when the server returns no user and no error", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });
    const error = await new RealAuthService().restoreSession(saved).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AuthError);
    expect((error as AuthError).code).not.toBe("network");
  });

  it("reports a network error when there is no signal, so the saved login is kept", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: new AuthRetryableFetchError("Network request failed", 0) });
    const error = await new RealAuthService().restoreSession(saved).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AuthError);
    expect((error as AuthError).code).toBe("network");
  });

  it("rejects when the tokens cannot be loaded at all", async () => {
    mockSetSession.mockResolvedValue({ data: {}, error: new AuthApiError("Invalid Refresh Token: Refresh Token Not Found", 400, "refresh_token_not_found") });
    await expect(new RealAuthService().restoreSession(saved)).rejects.toBeInstanceOf(AuthError);
    expect(mockGetUser).not.toHaveBeenCalled();
  });
});
