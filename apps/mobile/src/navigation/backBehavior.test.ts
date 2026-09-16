import { resolveChromeBack, resolveCoreBack, shouldExitOnSecondPress } from "./backBehavior.ts";

describe("resolveChromeBack (AppBar back button + hardware back on auth/setup routes)", () => {
  it("reproduces the prototype's goBack() map for every auth screen", () => {
    expect(resolveChromeBack("signin", "forgot")).toBe("welcome");
    expect(resolveChromeBack("signup", "forgot")).toBe("welcome");
    expect(resolveChromeBack("forgot", "forgot")).toBe("signin");
    expect(resolveChromeBack("sent", "forgot")).toBe("forgot");
    expect(resolveChromeBack("done", "forgot")).toBe("signin");
  });

  it("routes reset back to sent when reached from the forgot-password flow", () => {
    expect(resolveChromeBack("reset", "forgot")).toBe("sent");
  });

  it("routes reset back to wherever it was opened from outside the forgot flow", () => {
    expect(resolveChromeBack("reset", "profile")).toBe("profile");
    expect(resolveChromeBack("reset", "settings")).toBe("settings");
  });

  it("steps back one screen at a time through setup, in order", () => {
    expect(resolveChromeBack("permissions", "forgot")).toBe("welcome");
    expect(resolveChromeBack("pairing", "forgot")).toBe("permissions");
    expect(resolveChromeBack("aim", "forgot")).toBe("pairing");
    expect(resolveChromeBack("practice", "forgot")).toBe("aim");
  });

  it("has no back target for welcome, the root screen", () => {
    expect(resolveChromeBack("welcome", "forgot")).toBeNull();
  });
});

describe("resolveCoreBack (Android hardware back on core-app screens)", () => {
  it("asks to exit with confirmation from Home", () => {
    expect(resolveCoreBack("home")).toEqual({ kind: "exitAppWithConfirm" });
  });

  it("returns the other three tab screens to Home", () => {
    expect(resolveCoreBack("places")).toEqual({ kind: "navigate", to: "home" });
    expect(resolveCoreBack("log")).toEqual({ kind: "navigate", to: "home" });
    expect(resolveCoreBack("settings")).toEqual({ kind: "navigate", to: "home" });
  });

  it("stops guiding before leaving the guiding screen", () => {
    expect(resolveCoreBack("guiding")).toEqual({ kind: "stopGuidingThenNavigate", to: "home" });
  });

  it("returns search to places and currency/profile to their owning screens", () => {
    expect(resolveCoreBack("search")).toEqual({ kind: "navigate", to: "places" });
    expect(resolveCoreBack("currency")).toEqual({ kind: "navigate", to: "home" });
    expect(resolveCoreBack("profile")).toEqual({ kind: "navigate", to: "settings" });
  });

  it("returns the design-gap screens to their owning list", () => {
    expect(resolveCoreBack("addPlace")).toEqual({ kind: "navigate", to: "places" });
    expect(resolveCoreBack("emergencyContact")).toEqual({ kind: "navigate", to: "settings" });
  });

  it("dismisses an optional update but blocks back entirely on a mandatory one", () => {
    expect(resolveCoreBack("updateOptional")).toEqual({ kind: "navigate", to: "home" });
    expect(resolveCoreBack("updateMandatory")).toEqual({ kind: "blocked" });
  });

  it("blocks back on SOS only while a call is in progress", () => {
    expect(resolveCoreBack("sos", { sosState: "idle" })).toEqual({ kind: "navigate", to: "home" });
    expect(resolveCoreBack("sos", { sosState: "armed" })).toEqual({ kind: "navigate", to: "home" });
    expect(resolveCoreBack("sos", { sosState: "counting" })).toEqual({ kind: "navigate", to: "home" });
    expect(resolveCoreBack("sos", { sosState: "calling" })).toEqual({ kind: "blocked" });
  });
});

describe("shouldExitOnSecondPress (Home's double-back-to-exit)", () => {
  it("does not exit on the first press", () => {
    expect(shouldExitOnSecondPress(1000, null)).toBe(false);
  });

  it("exits on a second press within the window", () => {
    expect(shouldExitOnSecondPress(1000, 500)).toBe(true);
  });

  it("does not exit once the window has elapsed", () => {
    expect(shouldExitOnSecondPress(3000, 500, 2000)).toBe(false);
  });
});
