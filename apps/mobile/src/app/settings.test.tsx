import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import SettingsScreen from "./settings.tsx";
import EmergencyContactScreen from "./emergencyContact.tsx";
import WelcomeScreen from "./welcome.tsx";
import { services } from "@/services/container.ts";

function renderSettings() {
  return renderRoute({ settings: SettingsScreen, emergencyContact: EmergencyContactScreen, welcome: WelcomeScreen }, { initialUrl: "/settings" });
}

describe("SettingsScreen", () => {
  it("shows the seeded settings and emergency contact", async () => {
    await renderSettings();
    await waitFor(() => expect(screen.getByText("Priya · sister")).toBeTruthy());
  });

  it("changes the alert detail level and persists it", async () => {
    await renderSettings();
    await fireEvent.press(screen.getByText("Detailed"));
    await waitFor(async () => expect((await services.settings.getSettings()).alertDetail).toBe("detailed"));
  });

  it("has no placeholder switches left: spatial tone, practice walk, duck under TalkBack", async () => {
    await renderSettings();
    await waitFor(() => expect(screen.getByText("Priya · sister")).toBeTruthy());
    expect(screen.queryByLabelText("Spatial tone before speech")).toBeNull();
    expect(screen.queryByLabelText("Practice walk")).toBeNull();
    expect(screen.queryByLabelText("Duck under TalkBack")).toBeNull();
  });

  it("navigates to the emergency contact editor", async () => {
    const utils = await renderSettings();
    await waitFor(() => expect(screen.getByText("Priya · sister")).toBeTruthy());
    await fireEvent.press(screen.getByText("Emergency contacts"));
    expect(utils.getPathname()).toBe("/emergencyContact");
  });

  it("signs out and returns to welcome", async () => {
    const utils = await renderSettings();
    await fireEvent.press(screen.getByText("Sign out"));
    await waitFor(() => expect(utils.getPathname()).toBe("/welcome"));
    expect(await services.auth.getSession()).toBeNull();
  });
});
