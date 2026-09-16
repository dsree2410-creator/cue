import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import ProfileScreen from "./profile.tsx";
import ResetScreen from "./reset.tsx";
import SentScreen from "./sent.tsx";
import SettingsScreen from "./settings.tsx";
import WelcomeScreen from "./welcome.tsx";

function renderProfile() {
  return renderRoute(
    { profile: ProfileScreen, reset: ResetScreen, sent: SentScreen, settings: SettingsScreen, welcome: WelcomeScreen },
    { initialUrl: "/profile" },
  );
}

describe("ProfileScreen", () => {
  it("shows the seeded profile's name, email, and initials", async () => {
    await renderProfile();
    await waitFor(() => expect(screen.getByText("Asha Kumar")).toBeTruthy());
    expect(screen.getByText("asha.kumar@gmail.com")).toBeTruthy();
    expect(screen.getByText("AK")).toBeTruthy();
  });

  it("navigates to reset with from=profile for Change password", async () => {
    const utils = await renderProfile();
    await fireEvent.press(screen.getByText("Change password"));
    await waitFor(() => expect(utils.getPathname()).toBe("/reset"));
    expect(utils.getSearchParams()).toMatchObject({ from: "profile" });
  });

  it("sends a recovery code and jumps straight to sent for Reset password by email", async () => {
    const utils = await renderProfile();
    await waitFor(() => expect(screen.getByText("Asha Kumar")).toBeTruthy());
    await fireEvent.press(screen.getByText("Reset password by email"));
    await waitFor(() => expect(utils.getPathname()).toBe("/sent"));
    expect(utils.getSearchParams()).toMatchObject({ email: "asha.kumar@gmail.com" });
  });

  it("navigates to settings", async () => {
    const utils = await renderProfile();
    await fireEvent.press(screen.getByLabelText("Settings. Alert detail, audio and emergency contact"));
    expect(utils.getPathname()).toBe("/settings");
  });

  it("signs out and returns to welcome", async () => {
    const utils = await renderProfile();
    await fireEvent.press(screen.getByText("Sign out"));
    await waitFor(() => expect(utils.getPathname()).toBe("/welcome"));
  });
});
