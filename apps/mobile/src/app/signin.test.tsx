import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import SigninScreen from "./signin.tsx";
import ForgotScreen from "./forgot.tsx";
import HomeScreen from "./home.tsx";
import { authCopy } from "@/copy/index.ts";
import { services } from "@/services/container.ts";
import { MockAuthService } from "@/test/fakes/authService.ts";
import { setTermsAgreed, termsAgreed } from "@/state/termsAgreement.ts";

const auth = services.auth as unknown as MockAuthService;
auth.__setLatencyMs(0);

function renderSignin() {
  return renderRoute({ signin: SigninScreen, forgot: ForgotScreen, home: HomeScreen }, { initialUrl: "/signin" });
}

beforeEach(() => {
  auth.__reset();
  // Signing in needs the terms accepted; tests below that aren't about terms start accepted.
  setTermsAgreed(true);
});

describe("SigninScreen: terms and privacy notice", () => {
  it("won't sign in until the terms are accepted", async () => {
    setTermsAgreed(false);
    const signIn = jest.spyOn(services.auth, "signIn");
    await renderSignin();
    await fireEvent.changeText(screen.getByLabelText("Email"), "asha.kumar@gmail.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "Password1");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText(authCopy.errors.termsRequiredSignin)).toBeTruthy();
    expect(signIn).not.toHaveBeenCalled();
    signIn.mockRestore();
  });

  it("signs in once the terms checkbox is ticked, and asks again next time", async () => {
    setTermsAgreed(false);
    const utils = await renderSignin();
    await fireEvent.changeText(screen.getByLabelText("Email"), "asha.kumar@gmail.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "Password1");
    await fireEvent.press(screen.getByLabelText("I accept the terms and privacy notice"));
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(utils.getPathname()).toBe("/home"));
    expect(termsAgreed()).toBe(false);
    await services.sessionStorage.clear();
  });
});

describe("SigninScreen", () => {
  afterEach(async () => {
    await services.sessionStorage.clear();
  });

  it("rejects an invalid email before calling the backend", async () => {
    await renderSignin();
    await fireEvent.changeText(screen.getByLabelText("Email"), "not-an-email");
    await fireEvent.changeText(screen.getByLabelText("Password"), "Password1");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText(authCopy.errors.emailOnAccount)).toBeTruthy();
  });

  it("rejects a password under 8 characters before calling the backend", async () => {
    await renderSignin();
    await fireEvent.changeText(screen.getByLabelText("Email"), "asha.kumar@gmail.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "short");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText(authCopy.errors.passwordTooShort)).toBeTruthy();
  });

  it("shows the backend's own error for a wrong password", async () => {
    await renderSignin();
    await fireEvent.changeText(screen.getByLabelText("Email"), "asha.kumar@gmail.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "WrongPassword1");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(screen.getByText("That email and password don't match.")).toBeTruthy());
  });

  it("signs in and reaches home with the seeded demo account", async () => {
    const utils = await renderSignin();
    await fireEvent.changeText(screen.getByLabelText("Email"), "asha.kumar@gmail.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "Password1");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(utils.getPathname()).toBe("/home"));
  });

  it("persists the session when Keep me signed in is checked (the default)", async () => {
    await renderSignin();
    await fireEvent.changeText(screen.getByLabelText("Email"), "asha.kumar@gmail.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "Password1");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(async () => expect(await services.sessionStorage.load()).not.toBeNull());
  });

  it("does not persist the session when Keep me signed in is unchecked", async () => {
    await renderSignin();
    await fireEvent.press(screen.getByLabelText("Keep me signed in"));
    await fireEvent.changeText(screen.getByLabelText("Email"), "asha.kumar@gmail.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "Password1");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(async () => expect(await services.auth.getSession()).not.toBeNull());
    expect(await services.sessionStorage.load()).toBeNull();
  });

  it("navigates to forgot from the ghost button", async () => {
    const utils = await renderSignin();
    await fireEvent.press(screen.getByText("Forgot password?"));
    expect(utils.getPathname()).toBe("/forgot");
  });
});
