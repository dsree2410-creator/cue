import { isAuthRoute, isNoChromeRoute, isSetupRoute, showsBackButton, TAB_FOR_ROUTE, TAB_ITEMS, type RouteKey } from "./routeMeta.ts";

const ALL_ROUTES: RouteKey[] = [
  "welcome",
  "signup",
  "signin",
  "forgot",
  "sent",
  "reset",
  "done",
  "permissions",
  "pairing",
  "aim",
  "practice",
  "home",
  "search",
  "places",
  "guiding",
  "currency",
  "log",
  "settings",
  "profile",
  "sos",
  "addPlace",
  "emergencyContact",
  "updateOptional",
  "updateMandatory",
];

describe("routeMeta", () => {
  it("classifies auth routes exactly like the prototype's AUTH_SCREENS", () => {
    const auth = ALL_ROUTES.filter(isAuthRoute);
    expect(auth.sort()).toEqual(["done", "forgot", "reset", "sent", "signin", "signup"].sort());
  });

  it("classifies setup routes exactly like the prototype's onb list", () => {
    const setup = ALL_ROUTES.filter(isSetupRoute);
    expect(setup.sort()).toEqual(["aim", "pairing", "permissions", "practice", "welcome"].sort());
  });

  it("hides the AppBar back button only on welcome among setup routes", () => {
    expect(showsBackButton("welcome")).toBe(false);
    expect(showsBackButton("permissions")).toBe(true);
    expect(showsBackButton("pairing")).toBe(true);
    expect(showsBackButton("aim")).toBe(true);
    expect(showsBackButton("practice")).toBe(true);
  });

  it("shows the AppBar back button on every auth route, including welcome's own signin/signup", () => {
    for (const route of ["signin", "signup", "forgot", "sent", "reset", "done"] as const) {
      expect(showsBackButton(route)).toBe(true);
    }
  });

  it("never shows a back button on core-app routes", () => {
    const coreRoutes: RouteKey[] = ["home", "search", "places", "guiding", "currency", "log", "settings", "profile", "sos"];
    for (const route of coreRoutes) {
      expect(showsBackButton(route)).toBe(false);
    }
  });

  it("marks noChrome for exactly setup+auth routes", () => {
    for (const route of ALL_ROUTES) {
      expect(isNoChromeRoute(route)).toBe(isSetupRoute(route) || isAuthRoute(route));
    }
  });

  it("maps every core-app and design-gap route to one of the four tabs", () => {
    const coreAndGapRoutes: RouteKey[] = [
      "home",
      "search",
      "places",
      "guiding",
      "currency",
      "log",
      "settings",
      "profile",
      "sos",
      "addPlace",
      "emergencyContact",
      "updateOptional",
      "updateMandatory",
    ];
    const validTabIds = new Set(TAB_ITEMS.map((t) => t.id));
    for (const route of coreAndGapRoutes) {
      expect(TAB_FOR_ROUTE[route]).toBeDefined();
      expect(validTabIds.has(TAB_FOR_ROUTE[route]!)).toBe(true);
    }
  });

  it("leaves auth/setup routes without a tab mapping (the tab bar is hidden there)", () => {
    for (const route of ALL_ROUTES.filter(isNoChromeRoute)) {
      expect(TAB_FOR_ROUTE[route]).toBeUndefined();
    }
  });

  it("lists the tab items in the prototype's exact order", () => {
    expect(TAB_ITEMS.map((t) => t.id)).toEqual(["home", "places", "log", "settings"]);
  });
});
