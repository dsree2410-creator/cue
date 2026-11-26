import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import PlacesScreen from "./places.tsx";
import GuidingScreen from "./guiding.tsx";
import AddPlaceScreen from "./addPlace.tsx";
import { Alert } from "react-native";
import { services } from "@/services/container.ts";
import { placesCopy } from "@/copy/index.ts";
import { SpeechController } from "@/speech/SpeechController.ts";

// No camera in tests (see guidingCamera.test.tsx for the camera mode).
jest.mock("@/features/guiding/loadObstacleCamera.ts", () => ({ loadObstacleCamera: () => null }));

function renderPlaces() {
  return renderRoute({ places: PlacesScreen, guiding: GuidingScreen, addPlace: AddPlaceScreen }, { initialUrl: "/places" });
}

describe("PlacesScreen", () => {
  it("lists places with their real address (no made-up walk time), except the clinic's note", async () => {
    await renderPlaces();
    await waitFor(() => expect(screen.getByText("Jayanagar 4th Block")).toBeTruthy());
    expect(screen.getByText("MG Road")).toBeTruthy();
    expect(screen.getByText("Dr Rao · Wednesdays")).toBeTruthy();
  });

  it("starts guiding to a tapped place", async () => {
    const utils = await renderPlaces();
    await waitFor(() => expect(screen.getByText("Jayanagar 4th Block")).toBeTruthy());
    await fireEvent.press(screen.getByText("Jayanagar 4th Block"));
    await waitFor(() => expect(utils.getPathname()).toBe("/guiding"));
    expect(utils.getSearchParams()).toMatchObject({ placeId: "home" });
  });

  it("navigates to Add a place", async () => {
    const utils = await renderPlaces();
    await fireEvent.press(screen.getByText("Add a place"));
    expect(utils.getPathname()).toBe("/addPlace");
  });
});

describe("PlacesScreen: deleting a place (long press)", () => {
  type Button = { text?: string; onPress?: () => void };
  const pressInDialog = (label: string) =>
    jest.spyOn(Alert, "alert").mockImplementation((_title, _body, buttons) => {
      (buttons as Button[] | undefined)?.find((b) => b.text === label)?.onPress?.();
    });
  afterEach(() => jest.restoreAllMocks());

  it("asks first, then deletes it from the list and from storage", async () => {
    const alert = pressInDialog("Delete");
    const speakSpy = jest.spyOn(SpeechController.prototype, "speak");
    await renderPlaces();
    await waitFor(() => expect(screen.getByText("Metro station")).toBeTruthy());
    await fireEvent(screen.getByText("Metro station"), "longPress");
    expect(alert).toHaveBeenCalledWith("Delete Metro station?", placesCopy.confirmBody, expect.any(Array));
    await waitFor(() => expect(screen.queryByText("Metro station")).toBeNull());
    expect((await services.places.listPlaces()).some((p) => p.label === "Metro station")).toBe(false);
    expect(speakSpy).toHaveBeenCalledWith(placesCopy.deleted("Metro station"), expect.anything());
  });

  it("keeps the place when Cancel is chosen", async () => {
    pressInDialog("Cancel");
    await renderPlaces();
    await waitFor(() => expect(screen.getByText("Office")).toBeTruthy());
    await fireEvent(screen.getByText("Office"), "longPress");
    expect(screen.getByText("Office")).toBeTruthy();
    expect((await services.places.listPlaces()).some((p) => p.label === "Office")).toBe(true);
  });

  it("offers Delete place as a TalkBack action on each row", async () => {
    const alert = pressInDialog("Cancel");
    await renderPlaces();
    await waitFor(() => expect(screen.getByText("Office")).toBeTruthy());
    const row = screen.getByRole("button", { name: /^Office\./ });
    expect(row.props.accessibilityActions).toEqual([{ name: "longpress", label: placesCopy.deleteAction }]);
    expect(row.props.accessibilityHint).toBe(placesCopy.rowHint);
    await fireEvent(row, "accessibilityAction", { nativeEvent: { actionName: "longpress" } });
    expect(alert).toHaveBeenCalled();
  });

  it("says so when the delete fails, and keeps the place", async () => {
    pressInDialog("Delete");
    jest.spyOn(services.places, "deletePlace").mockRejectedValue(new Error("offline"));
    const speakSpy = jest.spyOn(SpeechController.prototype, "speak");
    await renderPlaces();
    await waitFor(() => expect(screen.getByText("Office")).toBeTruthy());
    await fireEvent(screen.getByText("Office"), "longPress");
    await waitFor(() => expect(speakSpy).toHaveBeenCalledWith(placesCopy.deleteFailed("Office"), expect.anything()));
    expect(screen.getByText("Office")).toBeTruthy();
  });
});
