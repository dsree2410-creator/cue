import type { IconName } from "@/theme/icons.ts";

/**
 * Every screen the app can navigate to, one key per route file under
 * src/app/. Mirrors the prototype's single `screen` state (Cue
 * Prototype.dc.html) plus the four M8/M11 design-gap screens
 * (addPlace/emergencyContact/updateOptional/updateMandatory) that have no
 * counterpart in the prototype's `screen` enum. Keys match
 * copy/screenTitles.ts exactly so `SCREEN_TITLES[route]` is always valid.
 */
export type RouteKey =
  | "welcome"
  | "signup"
  | "signin"
  | "forgot"
  | "sent"
  | "reset"
  | "done"
  | "permissions"
  | "aim"
  | "home"
  | "search"
  | "places"
  | "guiding"
  | "detect"
  | "log"
  | "settings"
  | "profile"
  | "sos"
  | "addPlace"
  | "emergencyContact"
  | "updateOptional"
  | "updateMandatory"
  | "readText"
  | "terms"
  | "verifyEmail";

// `AUTH_SCREENS` from the prototype, verbatim.
const AUTH_ROUTES: readonly RouteKey[] = ["signin", "signup", "forgot", "sent", "reset", "done", "terms", "verifyEmail"];

// The prototype's `onb` list, without the glasses-pairing step (simulated hardware, removed).
const SETUP_ROUTES: readonly RouteKey[] = ["welcome", "permissions", "aim"];

export function isAuthRoute(route: RouteKey): boolean {
  return AUTH_ROUTES.includes(route);
}

export function isSetupRoute(route: RouteKey): boolean {
  return SETUP_ROUTES.includes(route);
}

/** The prototype's `noChrome = onb || auth` — no app bar back/profile icon
 * distinction applies (it's governed separately by `route === 'welcome'`),
 * and no bottom tab bar. */
export function isNoChromeRoute(route: RouteKey): boolean {
  return isSetupRoute(route) || isAuthRoute(route);
}

/** The prototype's `showBack = (onb && screen !== 'welcome') || auth`. */
export function showsBackButton(route: RouteKey): boolean {
  return (isSetupRoute(route) && route !== "welcome") || isAuthRoute(route);
}

export type TabId = "home" | "places" | "log" | "settings";

/** The prototype's `tabFor` map, extended for the four design-gap screens
 * (kept off the prototype's map because it predates them) using the same
 * screen each one is reached from / returns to. */
export const TAB_FOR_ROUTE: Partial<Record<RouteKey, TabId>> = {
  home: "home",
  search: "places",
  places: "places",
  guiding: "home",
  detect: "home",
  log: "log",
  settings: "settings",
  profile: "settings",
  sos: "home",
  addPlace: "places",
  emergencyContact: "settings",
  updateOptional: "home",
  updateMandatory: "home",
  readText: "home",
};

export interface TabItemDef {
  id: TabId;
  label: string;
  icon: IconName;
}

// The prototype's `navItems`/`tabs` array, verbatim order and icons.
export const TAB_ITEMS: readonly TabItemDef[] = [
  { id: "home", label: "Home", icon: "house" },
  { id: "places", label: "Places", icon: "map-pin" },
  { id: "log", label: "Log", icon: "list" },
  { id: "settings", label: "Settings", icon: "settings" },
];
