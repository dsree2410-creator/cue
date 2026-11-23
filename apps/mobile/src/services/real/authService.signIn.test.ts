import { RealAuthService } from "./authService.ts";
import { AuthError } from "@/services/contracts/auth.ts";

// Admin-portal accounts have no app profile until their first app sign-in
// (2026-11-23: the same email works in the portal and the app).

const mockSignIn = jest.fn();
const mockProfile = jest.fn();
const mockRpc = jest.fn();

jest.mock("./supabaseClient.ts", () => ({
  supabaseClient: () => ({
    auth: { signInWithPassword: (...a: unknown[]) => mockSignIn(...a) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => mockProfile() }) }) }),
    rpc: (...a: unknown[]) => mockRpc(...a),
  }),
}));

const session = { user: { id: "u1", email: "boss@example.com" }, access_token: "a", refresh_token: "r" };

beforeEach(() => {
  mockSignIn.mockReset().mockResolvedValue({ data: { session }, error: null });
  mockProfile.mockReset();
  mockRpc.mockReset();
});

describe("RealAuthService.signIn", () => {
  it("signs in an app user with their profile, without creating anything", async () => {
    mockProfile.mockResolvedValue({ data: { full_name: "Asha" }, error: null });
    const s = await new RealAuthService().signIn({ email: "asha@example.com", password: "Password1", keepSignedIn: true });
    expect(s.fullName).toBe("Asha");
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("an admin account with no profile yet gets one, then is signed in", async () => {
    mockProfile.mockResolvedValueOnce({ data: null, error: null }).mockResolvedValueOnce({ data: { full_name: "Boss Admin" }, error: null });
    mockRpc.mockResolvedValue({ error: null });
    const s = await new RealAuthService().signIn({ email: "boss@example.com", password: "Password1", keepSignedIn: false });
    expect(mockRpc).toHaveBeenCalledWith("ensure_app_profile", { p_terms_accepted: true });
    expect(s.fullName).toBe("Boss Admin");
    expect(s.keepSignedIn).toBe(false);
  });

  it("an account the server won't give a profile gets a clear error", async () => {
    mockProfile.mockResolvedValue({ data: null, error: null });
    mockRpc.mockResolvedValue({ error: { code: "42501", message: "only for admin accounts" } });
    const error = await new RealAuthService().signIn({ email: "x@example.com", password: "Password1", keepSignedIn: true }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AuthError);
    expect((error as AuthError).message).toBe("This account can't be used in the Cue app.");
  });
});
