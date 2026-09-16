import type { RouteKey } from "./routeMeta.ts";

export interface LaunchState {
  /** Whether `SessionStorage.load()` returned a session — a `keepSignedIn:
   * false` session never gets this far after a restart (M15), so there is
   * no separate flag for it here. */
  hasSession: boolean;
  /** M10: true when the most recent successful update check said
   * `update_required` for the installed version code, OR that check
   * couldn't run this time but a prior one already set this sticky flag
   * (see updateGate.ts) — offline never un-blocks a mandatory update. */
  mandatoryUpdateRequired: boolean;
  /** A non-blocking "update available" interstitial (M8) — never shown
   * ahead of a required update or ahead of signing in. */
  optionalUpdateAvailable: boolean;
}

/**
 * Pure decision function for the very first screen the app shows. Kept
 * separate from the async work of loading a session and checking for
 * updates (src/app/index.tsx) so the priority order itself — mandatory
 * update, then signed-out, then optional update, then home — is a single
 * testable rule instead of scattered across awaited calls.
 */
export function decideLaunchRoute(state: LaunchState): RouteKey {
  if (state.mandatoryUpdateRequired) return "updateMandatory";
  if (!state.hasSession) return "welcome";
  if (state.optionalUpdateAvailable) return "updateOptional";
  return "home";
}
