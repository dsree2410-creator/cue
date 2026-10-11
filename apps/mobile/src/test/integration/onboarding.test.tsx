// Integration test (Task 31 — Section 12's "at least one full-journey test
// per major flow"): the Jest/RNTL analog of maestro/onboarding.yaml, one
// screen registered per hop, driven the same way each screen's own unit
// tests already drive it individually. Confirms the screens actually chain
// together end to end and that M14's setup-complete flag lands correctly —
// neither is exercised by any single-screen test on its own.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import SignupScreen from "@/app/signup.tsx";
import PermissionsScreen from "@/app/permissions.tsx";
import AimScreen from "@/app/aim.tsx";
import PracticeScreen from "@/app/practice.tsx";
import HomeScreen from "@/app/home.tsx";
import { services } from "@/services/container.ts";
import { MockAuthService } from "@/test/fakes/authService.ts";
import { readSetupComplete } from "@/navigation/setupGate.ts";

const auth = services.auth as unknown as MockAuthService;

describe("Onboarding journey (signup → permissions → aim → practice → home)", () => {
  beforeEach(async () => {
    auth.__reset();
    auth.__setLatencyMs(0);
    await AsyncStorage.clear();
  });

  it("carries a new user all the way from signup to a working Home screen", async () => {
    const utils = await renderRoute(
      { signup: SignupScreen, permissions: PermissionsScreen, aim: AimScreen, practice: PracticeScreen, home: HomeScreen },
      { initialUrl: "/signup" },
    );

    await fireEvent.changeText(screen.getByLabelText("Your name"), "New User");
    await fireEvent.changeText(screen.getByLabelText("Email"), "integration-test-user@example.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "Password1");
    await fireEvent.press(screen.getByLabelText("I accept the terms and privacy notice"));
    await fireEvent.press(screen.getByText("Create account and continue"));
    await waitFor(() => expect(utils.getPathname()).toBe("/permissions"));

    await fireEvent.press(screen.getByText("Skip for now"));
    expect(utils.getPathname()).toBe("/aim");

    // A real reading: Jest has no camera or ML Kit, so nothing is read — and nothing is made up.
    await fireEvent.press(screen.getByText("Read what I see"));
    await waitFor(() => expect(screen.getByText("Continue")).toBeTruthy());
    await fireEvent.press(screen.getByText("Continue"));
    expect(utils.getPathname()).toBe("/practice");

    expect(await readSetupComplete()).toBe(false);
    await fireEvent.press(screen.getByText("Skip the rest"));
    await waitFor(() => expect(utils.getPathname()).toBe("/home"));

    expect(await readSetupComplete()).toBe(true);
    expect(screen.getByText("Emergency call")).toBeTruthy();
    expect(screen.getByText("Start guiding")).toBeTruthy();
  });
});
