import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import ResetScreen from "./reset.tsx";
import DoneScreen from "./done.tsx";
import SettingsScreen from "./settings.tsx";
import { authCopy } from "@/copy/index.ts";
import { services } from "@/services/container.ts";
import { MockAuthService } from "@/test/fakes/authService.ts";

const auth = services.auth as unknown as MockAuthService;
auth.__setLatencyMs(0);

function renderResetFromForgot() {
  return renderRoute({ reset: ResetScreen, done: DoneScreen, settings: SettingsScreen }, { initialUrl: "/reset?from=forgot" });
}

function renderResetFromSettings() {
  return renderRoute({ reset: ResetScreen, done: DoneScreen, settings: SettingsScreen }, { initialUrl: "/reset?from=settings" });
}

describe("ResetScreen — from the forgot-password flow", () => {
  beforeEach(async () => {
    auth.__reset();
    await auth.sendRecoveryCode("asha.kumar@gmail.com");
    const code = auth.__getPendingRecoveryCode()!;
    await auth.verifyRecoveryCode("asha.kumar@gmail.com", code);
  });

  it("shows the forgot-flow heading and no current-password field", async () => {
    await renderResetFromForgot();
    expect(screen.getByText("Choose a new password")).toBeTruthy();
    expect(screen.queryByLabelText("Current password")).toBeNull();
  });

  it("rejects a password missing a required rule", async () => {
    await renderResetFromForgot();
    await fireEvent.changeText(screen.getByLabelText("New password"), "short");
    await fireEvent.changeText(screen.getByLabelText("Confirm new password"), "short");
    await fireEvent.press(screen.getByText("Save password"));
    expect(screen.getByText("At least 8 characters.")).toBeTruthy();
  });

  it("rejects mismatched passwords", async () => {
    await renderResetFromForgot();
    await fireEvent.changeText(screen.getByLabelText("New password"), "Password1");
    await fireEvent.changeText(screen.getByLabelText("Confirm new password"), "Password2");
    await fireEvent.press(screen.getByText("Save password"));
    expect(screen.getByText("Both passwords match.")).toBeTruthy();
  });

  it("saves the password and moves to done", async () => {
    const utils = await renderResetFromForgot();
    await fireEvent.changeText(screen.getByLabelText("New password"), "NewPassword1");
    await fireEvent.changeText(screen.getByLabelText("Confirm new password"), "NewPassword1");
    await fireEvent.press(screen.getByText("Save password"));
    await waitFor(() => expect(utils.getPathname()).toBe("/done"));
  });
});

describe("ResetScreen — changing password from settings (signed in)", () => {
  beforeEach(() => auth.__reset());

  it("shows the change-password heading and a current-password field", async () => {
    await renderResetFromSettings();
    expect(screen.getByText("Change your password")).toBeTruthy();
    expect(screen.getByLabelText("Current password")).toBeTruthy();
  });

  it("requires a current password before checking anything else", async () => {
    await renderResetFromSettings();
    await fireEvent.changeText(screen.getByLabelText("New password"), "NewPassword1");
    await fireEvent.changeText(screen.getByLabelText("Confirm new password"), "NewPassword1");
    await fireEvent.press(screen.getByText("Save password"));
    expect(screen.getByText(authCopy.errors.currentPasswordRequired)).toBeTruthy();
  });

  it("saves in place and returns to settings when the current password is correct", async () => {
    await auth.signIn({ email: "asha.kumar@gmail.com", password: "Password1", keepSignedIn: false });
    const utils = await renderResetFromSettings();
    await fireEvent.changeText(screen.getByLabelText("Current password"), "Password1");
    await fireEvent.changeText(screen.getByLabelText("New password"), "NewPassword1");
    await fireEvent.changeText(screen.getByLabelText("Confirm new password"), "NewPassword1");
    await fireEvent.press(screen.getByText("Save password"));
    await waitFor(() => expect(utils.getPathname()).toBe("/settings"));
  });
});
