import { AuthError, type AuthService, type Session, type SignInInput, type SignUpInput, type SignUpResult, type UpdatePasswordInput } from "@/services/contracts/auth.ts";

interface MockUser {
  id: string;
  email: string;
  password: string;
  fullName: string;
  termsAcceptedAt: string;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let idCounter = 1;
function nextId(): string {
  return `mock-user-${idCounter++}`;
}

const RECOVERY_CODE_TTL_MS = 30 * 60 * 1000;

/**
 * Seeded from the prototype's own sample data (Cue Prototype.dc.html:
 * `profileName = s.name.trim() || 'Asha Kumar'`, `profileEmail = ... ||
 * 'asha.kumar@gmail.com'`). Simulates realistic failures — wrong password,
 * an expired/wrong recovery code, network loss — so every error and
 * loading state in the auth screens can be exercised (Section 5).
 */
export class MockAuthService implements AuthService {
  private users = new Map<string, MockUser>();
  private currentSession: Session | null = null;
  private listeners = new Set<(session: Session | null) => void>();
  private pendingRecovery: { email: string; code: string; expiresAt: number } | null = null;
  /** Test hook: behave like Supabase with "Confirm email" on. */
  private requireEmailCode = false;
  private pendingSignups = new Map<string, { user: MockUser; code: string }>();
  private latencyMs = 250;
  private forceNetworkError = false;

  constructor() {
    this.seed();
  }

  private seed(): void {
    this.users = new Map();
    const seeded: MockUser = {
      id: nextId(),
      email: "asha.kumar@gmail.com",
      password: "Password1",
      fullName: "Asha Kumar",
      termsAcceptedAt: new Date("2026-01-01").toISOString(),
    };
    this.users.set(seeded.email, seeded);
  }

  /** Test/dev hook — never reachable from a release build's UI (Section 1). */
  __setForceNetworkError(value: boolean): void {
    this.forceNetworkError = value;
  }
  __setLatencyMs(ms: number): void {
    this.latencyMs = ms;
  }
  /** Test/dev hook — the real code is emailed, never surfaced in the UI or
   * any log; tests otherwise have no way to complete the recovery flow. */
  __getPendingRecoveryCode(): string | null {
    return this.pendingRecovery?.code ?? null;
  }
  __requireEmailCode(on: boolean): void {
    this.requireEmailCode = on;
  }
  __getPendingSignupCode(email: string): string | null {
    return this.pendingSignups.get(email.toLowerCase())?.code ?? null;
  }
  /** Test/dev hook — this class is a module-level singleton in the app's
   * service container (services.auth), so screen tests that sign up, sign
   * in, or change a password need a way back to a clean seeded state
   * between tests, the same way a fresh process would start. */
  __reset(): void {
    this.seed();
    this.currentSession = null;
    this.pendingRecovery = null;
    this.requireEmailCode = false;
    this.pendingSignups.clear();
  }

  private async simulateLatency(): Promise<void> {
    await delay(this.latencyMs);
    if (this.forceNetworkError) {
      throw new AuthError("network", "Cue can't reach the server. Check your connection.");
    }
  }

  private emit(): void {
    this.listeners.forEach((l) => l(this.currentSession));
  }

  async signUp(input: SignUpInput): Promise<SignUpResult> {
    await this.simulateLatency();
    if (this.users.has(input.email.toLowerCase())) {
      throw new AuthError("invalid_credentials", "An account with this email already exists.");
    }
    const user: MockUser = {
      id: nextId(),
      email: input.email.toLowerCase(),
      password: input.password,
      fullName: input.fullName,
      termsAcceptedAt: new Date().toISOString(),
    };
    if (this.requireEmailCode) {
      this.pendingSignups.set(user.email, { user, code: String(100000 + Math.floor(Math.random() * 900000)) });
      return { kind: "confirmEmail", email: user.email };
    }
    this.users.set(user.email, user);
    return { kind: "signedIn", session: this.startSession(user) };
  }

  private startSession(user: MockUser): Session {
    const session: Session = { userId: user.id, email: user.email, fullName: user.fullName, accessToken: `mock-token-${user.id}`, refreshToken: "", keepSignedIn: true };
    this.currentSession = session;
    this.emit();
    return session;
  }

  async verifySignupCode(email: string, code: string): Promise<Session> {
    await this.simulateLatency();
    const pending = this.pendingSignups.get(email.toLowerCase());
    if (!pending || pending.code !== code) throw new AuthError("code_invalid_or_expired", "That code is incorrect or has expired.");
    this.pendingSignups.delete(email.toLowerCase());
    this.users.set(pending.user.email, pending.user);
    return this.startSession(pending.user);
  }

  async resendSignupCode(email: string): Promise<void> {
    await this.simulateLatency();
    const pending = this.pendingSignups.get(email.toLowerCase());
    if (pending) pending.code = String(100000 + Math.floor(Math.random() * 900000));
  }

  async signIn(input: SignInInput): Promise<Session> {
    await this.simulateLatency();
    const user = this.users.get(input.email.toLowerCase());
    if (!user || user.password !== input.password) {
      throw new AuthError("invalid_credentials", "That email and password don't match.");
    }
    const session: Session = { userId: user.id, email: user.email, fullName: user.fullName, accessToken: `mock-token-${user.id}`, refreshToken: "", keepSignedIn: input.keepSignedIn };
    this.currentSession = session;
    this.emit();
    return session;
  }

  async signOut(): Promise<void> {
    await this.simulateLatency();
    this.currentSession = null;
    this.emit();
  }

  async sendRecoveryCode(email: string): Promise<void> {
    await this.simulateLatency();
    const user = this.users.get(email.toLowerCase());
    // Never confirm whether the account exists (Phase 1 D-password-reset).
    const code = user ? String(Math.floor(100000 + Math.random() * 900000)) : "000000";
    this.pendingRecovery = { email: email.toLowerCase(), code, expiresAt: Date.now() + RECOVERY_CODE_TTL_MS };
  }

  async verifyRecoveryCode(email: string, code: string): Promise<void> {
    await this.simulateLatency();
    const pending = this.pendingRecovery;
    if (!pending || pending.email !== email.toLowerCase() || pending.code !== code || Date.now() > pending.expiresAt) {
      throw new AuthError("code_invalid_or_expired", "That code is incorrect or has expired.");
    }
  }

  async updatePassword(input: UpdatePasswordInput): Promise<void> {
    await this.simulateLatency();
    const email = this.currentSession?.email ?? this.pendingRecovery?.email;
    const user = email ? this.users.get(email) : undefined;
    if (!user) {
      throw new AuthError("unknown", "Could not find your account.");
    }
    if (input.currentPassword !== undefined && input.currentPassword !== user.password) {
      throw new AuthError("invalid_credentials", "Your current password is incorrect.");
    }
    user.password = input.newPassword;
    this.pendingRecovery = null;
  }

  async signOutOtherSessions(): Promise<void> {
    await this.simulateLatency();
    // Mock: nothing else to revoke — there is only ever one in-memory
    // session in this process.
  }

  async getSession(): Promise<Session | null> {
    return this.currentSession;
  }

  onAuthStateChange(callback: (session: Session | null) => void): () => void {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  /** The mock's "session" is just this in-memory field — restoring one
   * found in secure storage is exactly setting it directly, no backend
   * round trip to make (there is no backend). See AuthService's own
   * comment on why this exists at all. */
  async restoreSession(session: Session): Promise<void> {
    this.currentSession = session;
    this.emit();
  }
}
