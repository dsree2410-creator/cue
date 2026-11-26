import "react-native-url-polyfill/auto";
import { AppState } from "react-native";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";

// Expo's env-var inlining only works with static `process.env.EXPO_PUBLIC_*`
// references (its babel plugin replaces them at build time), so each one is
// read by its literal name here rather than through a dynamic helper.
function requireEnv(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}. See .env.example and docs/local-setup.md.`);
  }
  return value;
}

/** Phase 4 (B1) — the app's one Supabase client. `persistSession: false`
 * and `autoRefreshToken: false` are deliberate: this app already has its
 * own session-persistence story (SecureSessionStorage, M15 — an
 * AES-256-CTR-encrypted AsyncStorage blob keyed by an Android-Keystore-backed
 * SecureStore key, built specifically to work around expo-secure-store's
 * ~2KB value limit) that every screen already calls explicitly
 * (signin.tsx/signup.tsx save it, settings.tsx/profile.tsx clear it,
 * app/index.tsx loads it at launch — Phase 2 architecture, unchanged
 * here). Letting supabase-js ALSO persist its own session would be a
 * second, redundant, conflicting persistence mechanism; instead
 * RealAuthService threads the access/refresh tokens through this app's
 * existing Session shape and calls restoreSession() once at launch (see
 * AuthService's own comment) to rehydrate this client's in-memory state
 * from what SecureSessionStorage already loaded.
 *
 * Tokens are refreshed in the background while the app is in the
 * foreground (autoRefreshToken + AppState, Supabase's React Native setup),
 * and every refresh is reported to onTokensRefreshed so savedLogin.ts can
 * write the new refresh token back to the saved login: Supabase replaces it
 * on each refresh, and a saved copy of the old one stops working. */
let client: SupabaseClient | null = null;
const refreshListeners = new Set<(session: Session) => void>();

/** Called with the new session each time the client refreshes its tokens. */
export function onTokensRefreshed(listener: (session: Session) => void): () => void {
  refreshListeners.add(listener);
  return () => refreshListeners.delete(listener);
}

export function supabaseClient(): SupabaseClient {
  if (!client) {
    const url = requireEnv("EXPO_PUBLIC_SUPABASE_URL", process.env.EXPO_PUBLIC_SUPABASE_URL);
    const anonKey = requireEnv("EXPO_PUBLIC_SUPABASE_ANON_KEY", process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);
    client = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: true, detectSessionInUrl: false },
    });
    const auth = client.auth;
    auth.onAuthStateChange((event, session) => {
      // Runs inside the client's auth lock: listeners must not call the client back synchronously.
      if (event === "TOKEN_REFRESHED" && session) for (const listener of refreshListeners) listener(session);
    });
    // Refresh only while Cue is on screen; a backgrounded app's timers don't run reliably.
    AppState.addEventListener("change", (state) => {
      if (state === "active") void auth.startAutoRefresh();
      else void auth.stopAutoRefresh();
    });
  }
  return client;
}
