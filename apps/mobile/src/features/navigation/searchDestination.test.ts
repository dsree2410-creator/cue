import { findDestination, setSearchDestination } from "./searchDestination.ts";

const SAVED = [{ id: "home", label: "Home", icon: "house" as const, addressText: "Jayanagar", latitude: 1, longitude: 2, sortOrder: 0 }];

describe("searched destinations (step C)", () => {
  it("finds a saved place by id, and the searched one by its search id", () => {
    expect(findDestination(SAVED, "home")?.label).toBe("Home");
    const id = setSearchDestination({ id: "p1", name: "Apollo Pharmacy", address: "Kothapet", latitude: 17.37, longitude: 78.54 });
    expect(id).toBe("search:p1");
    expect(findDestination(SAVED, id)).toMatchObject({ label: "Apollo Pharmacy", icon: "map-pin", latitude: 17.37, addressText: "Kothapet" });
    // An older search id (Cue restarted, or a newer search) isn't guessed at.
    expect(findDestination(SAVED, "search:old")).toBeNull();
    expect(findDestination(SAVED, undefined)).toBeNull();
  });
});
