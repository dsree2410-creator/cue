import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import PlacesScreen from "./places.tsx";
import GuidingScreen from "./guiding.tsx";
import AddPlaceScreen from "./addPlace.tsx";

// Simulated demo mode: the real camera needs a phone (see guidingCamera.test.tsx).
jest.mock("@/features/guiding/loadObstacleCamera.ts", () => ({ loadObstacleCamera: () => null }));

function renderPlaces() {
  return renderRoute({ places: PlacesScreen, guiding: GuidingScreen, addPlace: AddPlaceScreen }, { initialUrl: "/places" });
}

describe("PlacesScreen", () => {
  it("lists the seeded places with address and eta, except the clinic's note", async () => {
    await renderPlaces();
    await waitFor(() => expect(screen.getByText("Jayanagar 4th Block · 14 min walk")).toBeTruthy());
    expect(screen.getByText("MG Road · 8 min walk")).toBeTruthy();
    expect(screen.getByText("Dr Rao · Wednesdays")).toBeTruthy();
  });

  it("starts guiding to a tapped place", async () => {
    const utils = await renderPlaces();
    await waitFor(() => expect(screen.getByText("Jayanagar 4th Block · 14 min walk")).toBeTruthy());
    await fireEvent.press(screen.getByText("Jayanagar 4th Block · 14 min walk"));
    await waitFor(() => expect(utils.getPathname()).toBe("/guiding"));
    expect(utils.getSearchParams()).toMatchObject({ placeId: "home" });
  });

  it("navigates to Add a place", async () => {
    const utils = await renderPlaces();
    await fireEvent.press(screen.getByText("Add a place"));
    expect(utils.getPathname()).toBe("/addPlace");
  });
});
