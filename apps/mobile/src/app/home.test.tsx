import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import HomeScreen from "./home.tsx";
import SearchScreen from "./search.tsx";
import SosScreen from "./sos.tsx";
import SettingsScreen from "./settings.tsx";
import PermissionsScreen from "./permissions.tsx";
import { services } from "@/services/container.ts";
import { persistSetupComplete } from "@/navigation/setupGate.ts";

function renderHome() {
  return renderRoute(
    { home: HomeScreen, search: SearchScreen, sos: SosScreen, settings: SettingsScreen, permissions: PermissionsScreen },
    { initialUrl: "/home" },
  );
}

describe("HomeScreen", () => {
  beforeEach(async () => {
    await persistSetupComplete();
  });
  const spies: jest.SpyInstance[] = [];
  afterEach(() => spies.splice(0).forEach((s) => s.mockRestore()));

  it("shows the phone's real camera and location permissions — no made-up glasses or earphones", async () => {
    spies.push(jest.spyOn(services.permissions, "getCameraStatus").mockResolvedValue("granted"));
    await renderHome();
    // Location is off by default in tests.
    await waitFor(() => expect(screen.getByText(/Cue is on\. Camera allowed\. Location not allowed\./)).toBeTruthy());
    expect(screen.queryByText("Earphones")).toBeNull();
    expect(screen.queryByText(/Battery/)).toBeNull();
  });

  it("still opens with defaults when the server cannot answer, instead of failing", async () => {
    spies.push(jest.spyOn(services.settings, "getSettings").mockRejectedValue(new Error("No active session.")));
    spies.push(jest.spyOn(services.emergencyContact, "listContacts").mockRejectedValue(new Error("No active session.")));
    await renderHome();
    await waitFor(() => expect(screen.getByText("Start guiding")).toBeTruthy());
  });

  it("navigates to search from Start guiding", async () => {
    const utils = await renderHome();
    await fireEvent.press(screen.getByText("Start guiding"));
    expect(utils.getPathname()).toBe("/search");
  });

  it("no longer offers a Read a note action", async () => {
    await renderHome();
    expect(screen.queryByText("Read a note")).toBeNull();
  });

  it("navigates to sos from Emergency call", async () => {
    const utils = await renderHome();
    await fireEvent.press(screen.getByText("Emergency call"));
    expect(utils.getPathname()).toBe("/sos");
  });

  it("navigates to settings from the Alert detail row", async () => {
    const utils = await renderHome();
    await waitFor(() => expect(screen.getByText("Normal")).toBeTruthy());
    await fireEvent.press(screen.getByText("Alert detail"));
    expect(utils.getPathname()).toBe("/settings");
  });

  it("asks for a permission that is off when its row is tapped", async () => {
    spies.push(jest.spyOn(services.permissions, "getCameraStatus").mockResolvedValue("denied"));
    const request = jest.spyOn(services.permissions, "requestCamera").mockResolvedValue("granted");
    spies.push(request);
    await renderHome();
    await waitFor(() => expect(screen.getAllByText("Not allowed: tap to allow")).toHaveLength(2));
    await fireEvent.press(screen.getByText("Camera"));
    expect(request).toHaveBeenCalled();
    await waitFor(() => expect(screen.getByText("Allowed: obstacles and reading")).toBeTruthy());
  });

  it("routes to permissions when setup is not complete", async () => {
    await AsyncStorage.removeItem("cue.setup.complete.v1");

    const utils = await renderHome();
    await waitFor(() => expect(screen.getByText("Finish setup to allow the camera and location")).toBeTruthy());
    await fireEvent.press(screen.getByText("Setup"));
    expect(utils.getPathname()).toBe("/permissions");
  });
});
