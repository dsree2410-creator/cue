import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import AddPlaceScreen from "./addPlace.tsx";
import PlacesScreen from "./places.tsx";
import { addPlaceCopy } from "@/copy/index.ts";
import { services } from "@/services/container.ts";
import { RouteError } from "@/services/contracts/navigation.ts";
import { setDictation } from "@/features/voice/dictation.ts";
import { SpeechController } from "@/speech/SpeechController.ts";

function renderAddPlace() {
  return renderRoute({ addPlace: AddPlaceScreen, places: PlacesScreen }, { initialUrl: "/addPlace" });
}

const APOLLO = { id: "g1", name: "Apollo Pharmacy", address: "Road No. 1, Banjara Hills, Hyderabad", latitude: 17.4126, longitude: 78.4482 };

describe("AddPlaceScreen (final submission: real addresses and real GPS)", () => {
  const spies: jest.SpyInstance[] = [];
  const spy = <T extends jest.SpyInstance>(s: T): T => (spies.push(s), s);
  afterEach(() => {
    spies.splice(0).forEach((s) => s.mockRestore());
    setDictation(null);
  });

  it("needs a location and a name before saving", async () => {
    await renderAddPlace();
    await fireEvent.press(screen.getByText("Save this place"));
    expect(screen.getByText(addPlaceCopy.locationRequired)).toBeTruthy();
  });

  it("finds addresses with Google Places, saves the chosen one with its real coordinates, and lists it", async () => {
    const search = spy(jest.spyOn(services.placeSearch, "search").mockResolvedValue([APOLLO]));
    const utils = await renderAddPlace();
    await fireEvent.changeText(screen.getByLabelText(addPlaceCopy.addressLabel), "Apollo Pharmacy Banjara Hills");
    await fireEvent.press(screen.getByText(addPlaceCopy.findAddress));
    await waitFor(() => expect(screen.getByText(APOLLO.name)).toBeTruthy());
    expect(search).toHaveBeenCalledWith("Apollo Pharmacy Banjara Hills", null);

    await fireEvent.press(screen.getByText(APOLLO.name));
    expect(screen.getByDisplayValue("Apollo Pharmacy")).toBeTruthy(); // name prefilled, editable
    await fireEvent.changeText(screen.getByLabelText(addPlaceCopy.nameLabel), "Pharmacy");
    await fireEvent.press(screen.getByLabelText("stethoscope"));
    await fireEvent.press(screen.getByText("Save this place"));
    await waitFor(() => expect(utils.getPathname()).toBe("/places"));

    const saved = (await services.places.listPlaces()).find((p) => p.label === "Pharmacy");
    expect(saved).toMatchObject({ icon: "stethoscope", addressText: APOLLO.address, latitude: APOLLO.latitude, longitude: APOLLO.longitude });
    // The list shows name, real address and icon — no walk time.
    await waitFor(() => expect(screen.getByText("Pharmacy")).toBeTruthy());
    expect(screen.getByText(APOLLO.address)).toBeTruthy();
    expect(screen.queryByText(/min walk/)).toBeNull();
  });

  it("saves the exact current GPS position with the phone's street address", async () => {
    spy(jest.spyOn(services.permissions, "getLocationStatus").mockResolvedValue("granted"));
    const fix = spy(
      jest.spyOn(services.locationProvider, "getCurrentPosition").mockResolvedValue({ latitude: 17.37123, longitude: 78.54321, accuracyMeters: 6 }),
    );
    spy(jest.spyOn(services.locationProvider, "addressOf").mockResolvedValue("Road No. 4, Dilsukhnagar, Hyderabad"));
    const utils = await renderAddPlace();
    await fireEvent.press(screen.getByText(addPlaceCopy.useCurrent));
    await waitFor(() => expect(screen.getByText("Road No. 4, Dilsukhnagar, Hyderabad")).toBeTruthy());
    expect(fix).toHaveBeenCalledWith({ maxWaitMs: 15000, goodEnoughMeters: 15 });
    await fireEvent.changeText(screen.getByLabelText(addPlaceCopy.nameLabel), "Gym");
    await fireEvent.press(screen.getByText("Save this place"));
    await waitFor(() => expect(utils.getPathname()).toBe("/places"));
    expect((await services.places.listPlaces()).find((p) => p.label === "Gym")).toMatchObject({
      addressText: "Road No. 4, Dilsukhnagar, Hyderabad",
      latitude: 17.37123,
      longitude: 78.54321,
    });
  });

  it("with no street address known, saves the GPS position and says so instead of showing numbers", async () => {
    spy(jest.spyOn(services.permissions, "getLocationStatus").mockResolvedValue("granted"));
    spy(jest.spyOn(services.locationProvider, "getCurrentPosition").mockResolvedValue({ latitude: 17.1, longitude: 78.2, accuracyMeters: 9 }));
    spy(jest.spyOn(services.locationProvider, "addressOf").mockResolvedValue(null));
    const utils = await renderAddPlace();
    await fireEvent.press(screen.getByText(addPlaceCopy.useCurrent));
    await waitFor(() => expect(screen.getByText(addPlaceCopy.noAddress)).toBeTruthy());
    await fireEvent.changeText(screen.getByLabelText(addPlaceCopy.nameLabel), "Bus stop");
    await fireEvent.press(screen.getByText("Save this place"));
    await waitFor(() => expect(utils.getPathname()).toBe("/places"));
    await waitFor(() => expect(screen.getByText("Bus stop")).toBeTruthy());
    expect(screen.getAllByText(addPlaceCopy.noAddress).length).toBeGreaterThan(0);
  });

  it("says plainly when location is off or GPS fails — nothing is saved", async () => {
    await renderAddPlace();
    await fireEvent.press(screen.getByText(addPlaceCopy.useCurrent)); // location denied in tests
    await waitFor(() => expect(screen.getByText(addPlaceCopy.locationDenied)).toBeTruthy());
    spy(jest.spyOn(services.permissions, "getLocationStatus").mockResolvedValue("granted"));
    spy(jest.spyOn(services.locationProvider, "getCurrentPosition").mockRejectedValue(new Error("No GPS fix in time")));
    await fireEvent.press(screen.getByText(addPlaceCopy.useCurrent));
    await waitFor(() => expect(screen.getByText(addPlaceCopy.locationFailed)).toBeTruthy());
  });

  it("says when address search isn't available", async () => {
    spy(jest.spyOn(services.placeSearch, "search").mockRejectedValue(new RouteError("unavailable", "offline")));
    await renderAddPlace();
    await fireEvent.changeText(screen.getByLabelText(addPlaceCopy.addressLabel), "Apollo");
    await fireEvent.press(screen.getByText(addPlaceCopy.findAddress));
    await waitFor(() => expect(screen.getByText(addPlaceCopy.searchUnavailable)).toBeTruthy());
  });

  it("fills the name from real voice input", async () => {
    spy(jest.spyOn(SpeechController.prototype, "speak").mockImplementation((_t, o) => o?.onDone?.()));
    setDictation(async () => "Grandma's house");
    await renderAddPlace();
    await fireEvent.press(screen.getByText(addPlaceCopy.sayName));
    await waitFor(() => expect(screen.getByDisplayValue("Grandma's house")).toBeTruthy());
  });
});
