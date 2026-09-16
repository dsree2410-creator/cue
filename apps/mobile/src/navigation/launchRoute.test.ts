import { decideLaunchRoute } from "./launchRoute.ts";

describe("decideLaunchRoute", () => {
  it("goes to welcome when there is no persisted session", () => {
    expect(decideLaunchRoute({ hasSession: false, mandatoryUpdateRequired: false, optionalUpdateAvailable: false })).toBe("welcome");
  });

  it("goes to home when signed in with no update pending", () => {
    expect(decideLaunchRoute({ hasSession: true, mandatoryUpdateRequired: false, optionalUpdateAvailable: false })).toBe("home");
  });

  it("shows the optional-update interstitial when signed in and one is available", () => {
    expect(decideLaunchRoute({ hasSession: true, mandatoryUpdateRequired: false, optionalUpdateAvailable: true })).toBe("updateOptional");
  });

  it("blocks with the mandatory-update screen even when signed out", () => {
    expect(decideLaunchRoute({ hasSession: false, mandatoryUpdateRequired: true, optionalUpdateAvailable: false })).toBe("updateMandatory");
  });

  it("prioritizes a mandatory update over an available optional one", () => {
    expect(decideLaunchRoute({ hasSession: true, mandatoryUpdateRequired: true, optionalUpdateAvailable: true })).toBe("updateMandatory");
  });
});
