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
    await services.glasses.connect();
  });

  it("shows the spoken-on-launch card reflecting the glasses state", async () => {
    await renderHome();
    await waitFor(() => expect(screen.getByText(/Cue is on\. Camera connected/)).toBeTruthy());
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

  it("toggles glasses off and shows the Off badge", async () => {
    await renderHome();
    await waitFor(() => expect(screen.getByText("On")).toBeTruthy());
    await fireEvent.press(screen.getByText("Glasses"));
    await waitFor(() => expect(screen.getByText("Off")).toBeTruthy());
  });

  it("routes to permissions when setup is not complete", async () => {
    await AsyncStorage.removeItem("cue.setup.complete.v1");

    const utils = await renderHome();
    await waitFor(() => expect(screen.getByText("Finish setup to connect")).toBeTruthy());
    await fireEvent.press(screen.getByText("Glasses"));
    expect(utils.getPathname()).toBe("/permissions");
  });
});
