import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import SignupScreen from "./signup.tsx";
import SigninScreen from "./signin.tsx";
import PermissionsScreen from "./permissions.tsx";
import { authCopy } from "@/copy/index.ts";
import { services } from "@/services/container.ts";
import { MockAuthService } from "@/test/fakes/authService.ts";

// The container's `auth` is a real MockAuthService — its default 250ms
// simulated latency is only useful to exercise a real loading state, which
// isn't what these screen tests are checking, so it's zeroed here (its own
// unit tests in test/fakes/authService.test.ts already cover the
// latency/loading-state contract).
const auth = services.auth as unknown as MockAuthService;
auth.__setLatencyMs(0);

function renderSignup() {
  return renderRoute({ signup: SignupScreen, signin: SigninScreen, permissions: PermissionsScreen }, { initialUrl: "/signup" });
}

beforeEach(() => auth.__reset());

describe("SignupScreen", () => {
  it("rejects a name shorter than 2 characters", async () => {
    await renderSignup();
    await fireEvent.changeText(screen.getByLabelText("Your name"), "A");
    await fireEvent.changeText(screen.getByLabelText("Email"), "new-user@example.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "Password1");
    await fireEvent.press(screen.getByText("Create account and continue"));
    expect(screen.getByText(authCopy.errors.nameRequired)).toBeTruthy();
  });

  it("rejects an invalid email", async () => {
    await renderSignup();
    await fireEvent.changeText(screen.getByLabelText("Your name"), "New User");
    await fireEvent.changeText(screen.getByLabelText("Email"), "not-an-email");
    await fireEvent.changeText(screen.getByLabelText("Password"), "Password1");
    await fireEvent.press(screen.getByText("Create account and continue"));
    expect(screen.getByText(authCopy.errors.emailInvalid)).toBeTruthy();
  });

  it("rejects a password missing a required rule", async () => {
    await renderSignup();
    await fireEvent.changeText(screen.getByLabelText("Your name"), "New User");
    await fireEvent.changeText(screen.getByLabelText("Email"), "new-user-2@example.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "short");
    await fireEvent.press(screen.getByText("Create account and continue"));
    expect(screen.getByText("At least 8 characters.")).toBeTruthy();
  });

  it("requires the terms checkbox even with a valid name/email/password", async () => {
    await renderSignup();
    await fireEvent.changeText(screen.getByLabelText("Your name"), "New User");
    await fireEvent.changeText(screen.getByLabelText("Email"), "new-user-3@example.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "Password1");
    await fireEvent.press(screen.getByText("Create account and continue"));
    expect(screen.getByText(authCopy.errors.termsRequired)).toBeTruthy();
  });

  it("rejects an email that is already registered (the seeded demo account)", async () => {
    await renderSignup();
    await fireEvent.changeText(screen.getByLabelText("Your name"), "Asha Kumar");
    await fireEvent.changeText(screen.getByLabelText("Email"), "asha.kumar@gmail.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "Password1");
    await fireEvent.press(screen.getByLabelText("I accept the terms and privacy notice"));
    await fireEvent.press(screen.getByText("Create account and continue"));
    await waitFor(() => expect(screen.getByText("An account with this email already exists.")).toBeTruthy());
  });

  it("navigates to permissions after a successful signup", async () => {
    const utils = await renderSignup();
    await fireEvent.changeText(screen.getByLabelText("Your name"), "New User");
    await fireEvent.changeText(screen.getByLabelText("Email"), "brand-new-user@example.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "Password1");
    await fireEvent.press(screen.getByLabelText("I accept the terms and privacy notice"));
    await fireEvent.press(screen.getByText("Create account and continue"));
    await waitFor(() => expect(utils.getPathname()).toBe("/permissions"));
  });

  it("toggles password visibility and its label", async () => {
    await renderSignup();
    expect(screen.getByText("Show password")).toBeTruthy();
    await fireEvent.press(screen.getByText("Show password"));
    expect(screen.getByText("Hide password")).toBeTruthy();
  });

  it("navigates to signin from the ghost button", async () => {
    const utils = await renderSignup();
    await fireEvent.press(screen.getByText("I already have an account"));
    expect(utils.getPathname()).toBe("/signin");
  });
});
