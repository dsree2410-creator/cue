import { isAuthRoute, isSetupRoute, type RouteKey } from "./routeMeta.ts";

/**
 * Where a `reset` screen returns to. The prototype tracks this as
 * `state.resetFrom`, defaulting to `'forgot'` — set to `'forgot'` when
 * reached from the forgot-password flow, or to the calling screen
 * (`profile`/`settings`) when reached from a signed-in change-password flow.
 */
export type ResetOrigin = "forgot" | "profile" | "settings";

/**
 * The prototype's `goBack()` (Cue Prototype.dc.html), reproduced exactly —
 * this is also the AppBar back-button target for auth/setup screens, which
 * the web prototype's mouse-only interaction never needed to distinguish
 * from a hardware key. `null` means "no back target" (welcome is the root).
 */
export function resolveChromeBack(route: RouteKey, resetOrigin: ResetOrigin): RouteKey | null {
  if (isAuthRoute(route)) {
    if (route === "reset") {
      return resetOrigin === "forgot" ? "sent" : resetOrigin;
    }
    const authBack: Partial<Record<RouteKey, RouteKey>> = {
      signin: "welcome",
      signup: "welcome",
      forgot: "signin",
      sent: "forgot",
      done: "signin",
    };
    return authBack[route] ?? "signin";
  }

  if (isSetupRoute(route)) {
    const order: readonly RouteKey[] = ["welcome", "permissions", "pairing", "aim", "practice"];
    const i = order.indexOf(route);
    return i > 0 ? order[i - 1]! : null;
  }

  return null;
}

/**
 * Android's hardware back key on the nine core-app screens (Section 15) —
 * new ground the web prototype never had to cover, since a browser has no
 * back key distinct from the AppBar's own arrow. Modeled on the same
 * pattern the design already uses for its tab bar (`tabFor`) and its
 * `go()` transition (which stops guiding/SOS timers on any screen change
 * away from them): back behaves like tapping the underlying tab, except
 * where a screen has state a silent tab-jump would corrupt.
 */
export type CoreBackAction =
  | { kind: "exitAppWithConfirm" }
  | { kind: "navigate"; to: RouteKey }
  | { kind: "stopGuidingThenNavigate"; to: RouteKey }
  | { kind: "blocked" };

export type SosState = "idle" | "armed" | "counting" | "calling";

export function resolveCoreBack(route: RouteKey, opts: { sosState?: SosState } = {}): CoreBackAction {
  switch (route) {
    // The Home tab is the app's root once signed in — back here matches
    // Android's standard "exit with a confirmation toast" convention
    // rather than popping to nothing.
    case "home":
      return { kind: "exitAppWithConfirm" };

    // The other three tab-bar destinations: back returns to Home, same as
    // tapping the Home tab (`tabFor.home === 'home'`).
    case "places":
    case "log":
    case "settings":
      return { kind: "navigate", to: "home" };

    // Leaving mid-route must stop the alert timer — silently leaving it
    // running would keep speaking alerts for a route the screen no longer
    // shows (the same guarantee `go()` gives every other transition away
    // from 'guiding').
    case "guiding":
      return { kind: "stopGuidingThenNavigate", to: "home" };

    case "search":
      return { kind: "navigate", to: "places" };
    case "currency":
      return { kind: "navigate", to: "home" };
    case "profile":
      return { kind: "navigate", to: "settings" };
    case "addPlace":
      return { kind: "navigate", to: "places" };
    case "emergencyContact":
      return { kind: "navigate", to: "settings" };

    // M10: an optional update is dismissible, same as its own "Not now".
    case "updateOptional":
      return { kind: "navigate", to: "home" };
    // M9: a mandatory update blocks the app; only its own Emergency-call
    // button is an escape hatch, never the back key.
    case "updateMandatory":
      return { kind: "blocked" };

    // While a call is in progress, back must not be able to leave the
    // screen — matching how Android's own in-call UI ignores back. Any
    // other SOS state (idle/armed/counting) cancels, same as holding the
    // target again, and returns to Home.
    case "sos":
      return opts.sosState === "calling" ? { kind: "blocked" } : { kind: "navigate", to: "home" };

    default:
      return { kind: "navigate", to: "home" };
  }
}

const DOUBLE_PRESS_EXIT_WINDOW_MS = 2000;

/** Android's standard "press back again to exit" pattern for Home, the
 * app's root once signed in — pure so the 2-second window is testable
 * without a real clock or a rendered ToastAndroid. */
export function shouldExitOnSecondPress(now: number, lastPressAt: number | null, windowMs = DOUBLE_PRESS_EXIT_WINDOW_MS): boolean {
  return lastPressAt !== null && now - lastPressAt < windowMs;
}
