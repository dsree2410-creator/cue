import type { Session as SupabaseSession } from "@supabase/supabase-js";
import { AuthError, type AuthService, type Session, type SignInInput, type SignUpInput, type SignUpResult, type UpdatePasswordInput } from "@/services/contracts/auth.ts";
import { supabaseClient } from "./supabaseClient.ts";
import { mapAuthError } from "./errors.ts";

/** Phase 4 (B1) — real Supabase Auth behind the exact same AuthService
 * contract the mock implements (Section 1's whole point: no screen
 * changes). Not exercised against a live GoTrue instance in this sandbox
 * — see errors.ts's own comment and docs/local-setup.md. */
export class RealAuthService implements AuthService {
  private async toSession(supabaseSession: SupabaseSession, opts: { termsAccepted?: boolean } = {}): Promise<Session> {
    const readProfile = () => supabaseClient().from("profiles").select("full_name").eq("id", supabaseSession.user.id).maybeSingle();
    let { data: profile, error } = await readProfile();
    if (error) throw mapAuthError(error);
    if (!profile && opts.termsAccepted) {
      // An admin-portal account has no app profile until its first app
      // sign-in (product decision 2026-11-23: the same email works in both).
      // The server creates one for admins only, after the terms were accepted.
      const { error: rpcError } = await supabaseClient().rpc("ensure_app_profile", { p_terms_accepted: true });
      if (rpcError) throw new AuthError("unknown", "This account can't be used in the Cue app.");
      ({ data: profile, error } = await readProfile());
      if (error) throw mapAuthError(error);
    }
    if (!profile) throw new AuthError("unknown", "This account can't be used in the Cue app.");

    return {
      userId: supabaseSession.user.id,
      email: supabaseSession.user.email ?? "",
      fullName: profile.full_name as string,
      accessToken: supabaseSession.access_token,
      refreshToken: supabaseSession.refresh_token,
      keepSignedIn: true, // overwritten by the caller for signIn (see below); signUp always starts a fresh session the caller then persists per M15
    };
  }

  async signUp(input: SignUpInput): Promise<SignUpResult> {
    const { data, error } = await supabaseClient().auth.signUp({
      email: input.email,
      password: input.password,
      options: { data: { full_name: input.fullName, terms_accepted: input.termsAccepted } },
    });
    if (error) {
      if (error.code === "user_already_exists" || error.code === "email_exists") return { kind: "alreadyRegistered", email: input.email };
      throw mapAuthError(error);
    }
    // An address that already has an account gets no code; Supabase marks
    // that answer with a user that has no identities. Saying so (rather than
    // waiting for a code that never comes) is the product choice here, at the
    // cost of revealing that the address has an account.
    if (!data.session && data.user && (data.user.identities?.length ?? 0) === 0) {
      return { kind: "alreadyRegistered", email: input.email };
    }
    // Email confirmation on: no session until the emailed code is entered.
    if (!data.session) return { kind: "confirmEmail", email: input.email };
    return { kind: "signedIn", session: await this.toSession(data.session) };
  }

  async verifySignupCode(email: string, code: string): Promise<Session> {
    const { data, error } = await supabaseClient().auth.verifyOtp({ email, token: code, type: "signup" });
    if (error) throw mapAuthError(error);
    if (!data.session) throw new AuthError("code_invalid_or_expired", "That code is incorrect or has expired.");
    return this.toSession(data.session);
  }

  async resendSignupCode(email: string): Promise<void> {
    const { error } = await supabaseClient().auth.resend({ type: "signup", email });
    if (error) throw mapAuthError(error);
  }

  async signIn(input: SignInInput): Promise<Session> {
    const { data, error } = await supabaseClient().auth.signInWithPassword({ email: input.email, password: input.password });
    if (error) throw mapAuthError(error);
    // Sign in only goes ahead once the terms are accepted (signin.tsx).
    const session = await this.toSession(data.session, { termsAccepted: true });
    return { ...session, keepSignedIn: input.keepSignedIn };
  }

  async signOut(): Promise<void> {
    const { error } = await supabaseClient().auth.signOut({ scope: "local" });
    if (error) throw mapAuthError(error);
  }

  async sendRecoveryCode(email: string): Promise<void> {
    // Always resolves regardless of whether the email exists — GoTrue's
    // own resetPasswordForEmail already never reveals which (Section 7.1);
    // the 6-digit-code-vs-link choice is the send-email hook's job
    // (account_type in app_metadata), not this call's.
    await supabaseClient().auth.resetPasswordForEmail(email);
  }

  async verifyRecoveryCode(email: string, code: string): Promise<void> {
    // Exchanging a recovery code for a session IS the verification — a
    // wrong/expired code fails here with no session ever established.
    const { error } = await supabaseClient().auth.verifyOtp({ email, token: code, type: "recovery" });
    if (error) throw mapAuthError(error);
  }

  async updatePassword(input: UpdatePasswordInput): Promise<void> {
    const client = supabaseClient();
    if (input.currentPassword !== undefined) {
      // Changing password from a signed-in session (Profile/Settings):
      // Supabase has no direct "verify current password" call, so this
      // re-authenticates with it first — the idiomatic way to confirm it
      // without inventing a new backend endpoint.
      const { data: userData, error: userError } = await client.auth.getUser();
      if (userError || !userData.user?.email) throw mapAuthError(userError ?? new Error("no current user"));
      const { error: reauthError } = await client.auth.signInWithPassword({ email: userData.user.email, password: input.currentPassword });
      if (reauthError) throw new AuthError("invalid_credentials", "Your current password is incorrect.");
    }
    const { error } = await client.auth.updateUser({ password: input.newPassword });
    if (error) throw mapAuthError(error);
  }

  async signOutOtherSessions(): Promise<void> {
    const { error } = await supabaseClient().auth.signOut({ scope: "others" });
    if (error) throw mapAuthError(error);
  }

  async getSession(): Promise<Session | null> {
    const { data, error } = await supabaseClient().auth.getSession();
    if (error || !data.session) return null;
    return this.toSession(data.session);
  }

  onAuthStateChange(callback: (session: Session | null) => void): () => void {
    const { data } = supabaseClient().auth.onAuthStateChange((_event, supabaseSession) => {
      if (!supabaseSession) {
        callback(null);
        return;
      }
      void this.toSession(supabaseSession).then(callback);
    });
    return () => data.subscription.unsubscribe();
  }

  async restoreSession(session: Session): Promise<void> {
    const client = supabaseClient();
    const { error } = await client.auth.setSession({
      access_token: session.accessToken,
      refresh_token: session.refreshToken,
    });
    if (error) throw mapAuthError(error);
    // setSession only reads the tokens and checks their own expiry time. It
    // does not ask the server, so a deleted account or a session the server
    // has cancelled (a password reset, "sign out other devices") still looks
    // valid on the phone for up to an hour. Ask the server now, so launch
    // can send the user to sign in instead of opening Home and failing on
    // its first request. No signal maps to the "network" error, which the
    // launch code treats as "keep the saved login".
    const { data, error: userError } = await client.auth.getUser();
    if (userError || !data.user) {
      throw mapAuthError(userError ?? new Error("The saved login no longer matches an account."));
    }
  }
}
