import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import AddPlaceScreen from "./addPlace.tsx";
import PlacesScreen from "./places.tsx";
import { addPlaceCopy } from "@/copy/index.ts";
import { services } from "@/services/container.ts";

function renderAddPlace() {
  return renderRoute({ addPlace: AddPlaceScreen, places: PlacesScreen }, { initialUrl: "/addPlace" });
}

describe("AddPlaceScreen", () => {
  it("requires a name before saving", async () => {
    await renderAddPlace();
    await fireEvent.press(screen.getByText("Save this place"));
    expect(screen.getByText(addPlaceCopy.nameRequired)).toBeTruthy();
  });

  it("fills the name from the simulated voice input", async () => {
    await renderAddPlace();
    await fireEvent.press(screen.getByText("Say the name"));
    await waitFor(() => expect(screen.getByDisplayValue("Office")).toBeTruthy());
  });

  it("saves a new place with the real device location and returns to places", async () => {
    const utils = await renderAddPlace();
    await fireEvent.changeText(screen.getByLabelText(addPlaceCopy.typedFallbackLabel), "Gym");
    await fireEvent.press(screen.getByText("Save this place"));
    await waitFor(() => expect(utils.getPathname()).toBe("/places"));
    const places = await services.places.listPlaces();
    expect(places.some((p) => p.label === "Gym")).toBe(true);
  });

  it("cancels back to places without saving", async () => {
    const utils = await renderAddPlace();
    await fireEvent.press(screen.getByText("Cancel"));
    expect(utils.getPathname()).toBe("/places");
  });
});
