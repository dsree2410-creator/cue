import type { Session as SupabaseSession } from "@supabase/supabase-js";
import { AuthError } from "@/services/contracts/auth.ts";
import type { SessionStorage } from "@/services/contracts/device.ts";
import { onTokensRefreshed, supabaseClient } from "./supabaseClient.ts";
import { mapAuthError } from "./errors.ts";

// Keeps the Supabase client's login and the login saved on the phone in step.
//
// Found on the phone (2026-11-22): every feature that reads the account
// (places, settings, contacts, profile, Guiding) failed with "No active
// session" while Read text, which never asks the server, kept working.
// Three gaps let the client end up with no login while the app was open:
//
// 1. Supabase replaces the refresh token on every refresh, but the copy saved
//    on the phone was never updated. The saved access token is older than an
//    hour on almost every launch, so launch has to refresh it, and the next
//    launch tried the already-used refresh token again.
// 2. If that refresh at launch hit no signal (or the server was slow to
//    wake), the app kept the saved login and opened Home, but the client was
//    left with no session and nothing ever loaded it again.
// 3. A request with no session threw straight to the screen, which had no
//    catch: a red error box.
//
// Now: refreshed tokens are written back to the saved login; a request that
// finds the client empty loads the saved login first; and if there is truly
// no login left, the app is told (onSessionLost) and opens the sign-in
// screens instead of failing screen by screen.

let storage: SessionStorage | null = null;
let recovering: Promise<boolean> | null = null;
const lostListeners = new Set<() => void>();

/** Wire the phone's saved-login store in (container.ts). Touches no network. */
export function connectSavedLogin(sessionStorage: SessionStorage): void {
  storage = sessionStorage;
  onTokensRefreshed((session) => void saveRefreshedTokens(session));
}

/** The app has no usable login any more: go to the signed-out screens. */
export function onSessionLost(listener: () => void): () => void {
  lostListeners.add(listener);
  return () => lostListeners.delete(listener);
}

async function saveRefreshedTokens(session: SupabaseSession): Promise<void> {
  if (!storage) return;
  try {
    const saved = await storage.load();
    // Only a login the user chose to keep ("Keep me signed in"), and only the same account.
    if (!saved || saved.userId !== session.user.id) return;
    if (saved.accessToken === session.access_token && saved.refreshToken === session.refresh_token) return;
    await storage.save({ ...saved, accessToken: session.access_token, refreshToken: session.refresh_token });
  } catch {
    // The in-memory login still works; the next refresh tries again.
  }
}

/** The client's own login (it refreshes an expired access token itself). */
async function clientUserId(): Promise<string | null> {
  const { data, error } = await supabaseClient().auth.getSession();
  if (data.session) return data.session.user.id;
  if (error && mapAuthError(error).code === "network") throw mapAuthError(error);
  return null;
}

/** Load the saved login into an empty client. True if it worked. Concurrent callers share one attempt. */
function recoverSavedLogin(): Promise<boolean> {
  recovering ??= (async () => {
    try {
      const saved = await storage?.load();
      if (!saved?.refreshToken) return false;
      const { data, error } = await supabaseClient().auth.setSession({ access_token: saved.accessToken, refresh_token: saved.refreshToken });
      if (error) {
        const mapped = mapAuthError(error);
        // No signal: keep the saved login, try again on the next request.
        if (mapped.code === "network") throw mapped;
        await storage?.clear().catch(() => undefined);
        return false;
      }
      return Boolean(data.session);
    } finally {
      recovering = null;
    }
  })();
  return recovering;
}

/** The signed-in user's id. Loads the saved login if the client lost it; otherwise reports the login as gone. */
export async function currentUserId(): Promise<string> {
  const id = (await clientUserId()) ?? ((await recoverSavedLogin()) ? await clientUserId() : null);
  if (id) return id;
  for (const listener of lostListeners) listener();
  throw new AuthError("unknown", "No active session.");
}
