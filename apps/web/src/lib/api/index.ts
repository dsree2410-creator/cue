import "server-only";
import { MockAdminBackend } from "./mock/backend";

export type { AdminApi } from "./adminApi";
export type { AuthApi, AuthIdentity } from "./authApi";
export type { DownloadResolution, PublicApi, PublicRelease } from "./publicApi";
export * from "./contracts";

// W1: no real backend credentials in this phase — this is the one line
// that would change to swap in a real Supabase-backed implementation.
// Every screen imports `adminApi`/`authApi` from here, never a concrete
// class, so that swap never touches a screen.
const backend = new MockAdminBackend();

export const adminApi = backend;
export const authApi = backend;
export const publicApi = backend;

/** Test-only escape hatch — see MockAdminBackend's own __-prefixed methods.
 * Not exported from a path any screen imports. */
export const __mockBackend = backend;
