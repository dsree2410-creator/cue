import "react-native-url-polyfill/auto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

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
 * from what SecureSessionStorage already loaded. */
let client: SupabaseClient | null = null;

export function supabaseClient(): SupabaseClient {
  if (!client) {
    const url = requireEnv("EXPO_PUBLIC_SUPABASE_URL", process.env.EXPO_PUBLIC_SUPABASE_URL);
    const anonKey = requireEnv("EXPO_PUBLIC_SUPABASE_ANON_KEY", process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);
    client = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  return client;
}
