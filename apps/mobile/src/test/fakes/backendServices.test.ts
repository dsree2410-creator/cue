import { MAX_SAVED_PLACES } from "@/services/contracts/backend.ts";
import {
  MockActivityService,
  MockEmergencyContactRepository,
  MockPlacesRepository,
  MockProfileRepository,
  MockSettingsRepository,
} from "./backendServices.ts";

describe("MockProfileRepository", () => {
  it("returns the seeded profile", async () => {
    const repo = new MockProfileRepository();
    const profile = await repo.getProfile();
    expect(profile.fullName).toBe("Asha Kumar");
    expect(profile.email).toBe("asha.kumar@gmail.com");
  });

  it("updates and trims the full name", async () => {
    const repo = new MockProfileRepository();
    const updated = await repo.updateFullName("  New Name  ");
    expect(updated.fullName).toBe("New Name");
    expect((await repo.getProfile()).fullName).toBe("New Name");
  });

  it("rejects an empty name", async () => {
    const repo = new MockProfileRepository();
    await expect(repo.updateFullName("   ")).rejects.toThrow();
  });

  it("rejects a name longer than 120 characters", async () => {
    const repo = new MockProfileRepository();
    await expect(repo.updateFullName("a".repeat(121))).rejects.toThrow();
  });
});

describe("MockSettingsRepository", () => {
  it("returns the seeded defaults", async () => {
    const repo = new MockSettingsRepository();
    expect(await repo.getSettings()).toEqual({ alertDetail: "normal", spatialTone: true, duckUnderTalkback: true });
  });

  it("merges a partial patch", async () => {
    const repo = new MockSettingsRepository();
    const updated = await repo.updateSettings({ spatialTone: false });
    expect(updated).toEqual({ alertDetail: "normal", spatialTone: false, duckUnderTalkback: true });
  });

  it("simulates a save failure exactly once when forced", async () => {
    const repo = new MockSettingsRepository();
    repo.__forceNextSaveToFail = true;
    await expect(repo.updateSettings({ spatialTone: false })).rejects.toThrow();
    // The flag is consumed by the failed attempt, so the retry succeeds and
    // the settings are unchanged from before the failed call.
    const updated = await repo.updateSettings({ spatialTone: false });
    expect(updated.spatialTone).toBe(false);
  });
});

describe("MockPlacesRepository", () => {
  it("lists the seeded places sorted by sortOrder", async () => {
    const repo = new MockPlacesRepository();
    const places = await repo.listPlaces();
    expect(places.map((p) => p.id)).toEqual(["home", "office", "metro", "clinic", "coffee"]);
  });

  it("adds a new place at the end", async () => {
    const repo = new MockPlacesRepository();
    const added = await repo.addPlace({ label: "Gym", icon: "map-pin", addressText: "Koramangala", latitude: 12.93, longitude: 77.62 });
    const places = await repo.listPlaces();
    expect(places.at(-1)?.id).toBe(added.id);
    expect(places.at(-1)?.label).toBe("Gym");
  });

  it("rejects adding beyond the maximum saved places", async () => {
    const repo = new MockPlacesRepository();
    for (let i = repo["places"].length; i < MAX_SAVED_PLACES; i++) {
      await repo.addPlace({ label: `Place ${i}`, icon: "map-pin", addressText: "Somewhere", latitude: 0, longitude: 0 });
    }
    await expect(repo.addPlace({ label: "One too many", icon: "map-pin", addressText: "Nowhere", latitude: 0, longitude: 0 })).rejects.toThrow();
  });
});

describe("MockEmergencyContactRepository", () => {
  const ravi = { name: "Ravi", relationship: "brother", phoneE164: "+919800000000" };
  const priya = { name: "Priya", relationship: "sister", phoneE164: "+919812345678" };

  it("returns the seeded contact as priority 1", async () => {
    const repo = new MockEmergencyContactRepository();
    expect(await repo.listContacts()).toEqual([{ ...priya, priority: 1 }]);
  });

  it("saves the list in priority order", async () => {
    const repo = new MockEmergencyContactRepository();
    const saved = await repo.saveContacts([ravi, priya]);
    expect(saved).toEqual([
      { ...ravi, priority: 1 },
      { ...priya, priority: 2 },
    ]);
    expect(await repo.listContacts()).toEqual(saved);
  });

  it("accepts up to four contacts, and an empty list", async () => {
    const repo = new MockEmergencyContactRepository();
    expect(await repo.saveContacts([ravi, priya, ravi, priya])).toHaveLength(4);
    await expect(repo.saveContacts([ravi, priya, ravi, priya, ravi])).rejects.toThrow();
    expect(await repo.saveContacts([])).toEqual([]);
  });
});

describe("MockActivityService", () => {
  it("records each call", async () => {
    const service = new MockActivityService();
    await service.recordAppActivity(10203, "1.2.3");
    expect(service.calls).toHaveLength(1);
    expect(service.calls[0]).toMatchObject({ versionCode: 10203, versionName: "1.2.3" });
  });
});
