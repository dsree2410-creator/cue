import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import * as Location from "expo-location";
import { Linking, PermissionsAndroid } from "react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import PermissionsScreen from "./permissions.tsx";
import AimScreen from "./aim.tsx";

function renderPermissions() {
  return renderRoute({ permissions: PermissionsScreen, aim: AimScreen }, { initialUrl: "/permissions" });
}

describe("PermissionsScreen", () => {
  beforeEach(() => {
    jest.spyOn(PermissionsAndroid, "check").mockResolvedValue(false);
    jest.spyOn(PermissionsAndroid, "request").mockResolvedValue(PermissionsAndroid.RESULTS.DENIED);
    (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: "denied", canAskAgain: true });
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: "denied", canAskAgain: true });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("shows all three permissions as Needed before anything is granted", async () => {
    await renderPermissions();
    await waitFor(() => expect(screen.getAllByText("Needed")).toHaveLength(3));
    expect(screen.getByText("Allow permissions")).toBeTruthy();
  });

  it("requests the camera permission when its row is tapped and shows Granted on success", async () => {
    (PermissionsAndroid.request as jest.Mock).mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);
    await renderPermissions();
    await waitFor(() => expect(screen.getAllByText("Needed")).toHaveLength(3));
    await fireEvent.press(screen.getByText("Camera"));
    await waitFor(() => expect(screen.getAllByText("Granted")).toHaveLength(1));
  });

  it("opens app settings instead of re-requesting an already-granted permission", async () => {
    jest.spyOn(PermissionsAndroid, "check").mockResolvedValue(true);
    const openSettings = jest.spyOn(Linking, "openSettings").mockResolvedValue(undefined);
    await renderPermissions();
    await waitFor(() => expect(screen.getAllByText("Granted").length).toBeGreaterThan(0));
    await fireEvent.press(screen.getByText("Camera"));
    await waitFor(() => expect(openSettings).toHaveBeenCalled());
  });

  it("the main CTA requests location and flips to Continue once everything is granted", async () => {
    jest.spyOn(PermissionsAndroid, "check").mockResolvedValue(true);
    (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: "granted", canAskAgain: true });
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: "granted", canAskAgain: true });
    await renderPermissions();
    await waitFor(() => expect(screen.getByText("Continue")).toBeTruthy());
  });

  it("goes to the reading check (step 2 of 2) from Skip for now — no glasses pairing", async () => {
    const utils = await renderPermissions();
    await fireEvent.press(screen.getByText("Skip for now"));
    expect(utils.getPathname()).toBe("/aim");
  });
});
