import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import SignupScreen from "./signup.tsx";
import SigninScreen from "./signin.tsx";
import PermissionsScreen from "./permissions.tsx";
import TermsScreen from "./terms.tsx";
import VerifyEmailScreen from "./verifyEmail.tsx";
import { authCopy, termsCopy, verifyEmailCopy } from "@/copy/index.ts";
import { services } from "@/services/container.ts";
import { MockAuthService } from "@/test/fakes/authService.ts";
import { setTermsAgreed, termsAgreed } from "@/state/termsAgreement.ts";

// The container's `auth` is a real MockAuthService — its default 250ms
// simulated latency is only useful to exercise a real loading state, which
// isn't what these screen tests are checking, so it's zeroed here (its own
// unit tests in test/fakes/authService.test.ts already cover the
// latency/loading-state contract).
const auth = services.auth as unknown as MockAuthService;
auth.__setLatencyMs(0);

function renderSignup() {
  return renderRoute(
    { signup: SignupScreen, signin: SigninScreen, permissions: PermissionsScreen, terms: TermsScreen, verifyEmail: VerifyEmailScreen },
    { initialUrl: "/signup" },
  );
}

beforeEach(() => auth.__reset());

beforeEach(() => setTermsAgreed(false));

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

  it("sends an email that already has an account to Sign in (the seeded demo account)", async () => {
    const utils = await renderSignup();
    await fireEvent.changeText(screen.getByLabelText("Your name"), "Asha Kumar");
    await fireEvent.changeText(screen.getByLabelText("Email"), "asha.kumar@gmail.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "Password1");
    await fireEvent.press(screen.getByLabelText("I accept the terms and privacy notice"));
    await fireEvent.press(screen.getByText("Create account and continue"));
    await waitFor(() => expect(utils.getPathname()).toBe("/signin"));
    expect(screen.getByText(authCopy.alreadyRegistered)).toBeTruthy();
    expect(screen.getByLabelText("Email").props.value).toBe("asha.kumar@gmail.com");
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

describe("SignupScreen: terms, and checking the email is real (final submission)", () => {
  async function fillForm(email: string) {
    await fireEvent.changeText(screen.getByLabelText("Your name"), "Asha Rao");
    await fireEvent.changeText(screen.getByLabelText("Email"), email);
    await fireEvent.changeText(screen.getByLabelText("Password"), "Password1");
    await fireEvent.press(screen.getByLabelText("I accept the terms and privacy notice"));
  }
  afterEach(() => jest.restoreAllMocks());

  it("opens the full terms and privacy notice, and comes back with the form as it was", async () => {
    const utils = await renderSignup();
    await fireEvent.changeText(screen.getByLabelText("Your name"), "Asha Rao");
    await fireEvent.press(screen.getByText(termsCopy.link));
    await waitFor(() => expect(utils.getPathname()).toBe("/terms"));
    for (const section of termsCopy.sections) expect(screen.getByText(section.heading)).toBeTruthy();
    expect(screen.getByText(/Cue never tells you that a road or crossing is safe/)).toBeTruthy();
    await fireEvent.press(screen.getByText(termsCopy.agree));
    await waitFor(() => expect(utils.getPathname()).toBe("/signup"));
    expect(screen.getByDisplayValue("Asha Rao")).toBeTruthy();
    // "I agree" ticks the box on Create account.
    expect(termsAgreed()).toBe(true);
  });

  it("I don't agree: comes back unticked, and the account isn't created", async () => {
    const signUp = jest.spyOn(services.auth, "signUp");
    const utils = await renderSignup();
    await fireEvent.changeText(screen.getByLabelText("Your name"), "Asha Rao");
    await fireEvent.changeText(screen.getByLabelText("Email"), "asha.rao@gmail.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "Password1");
    await fireEvent.press(screen.getByText(termsCopy.link));
    await waitFor(() => expect(utils.getPathname()).toBe("/terms"));
    await fireEvent.press(screen.getByText(termsCopy.disagree));
    await waitFor(() => expect(utils.getPathname()).toBe("/signup"));
    expect(termsAgreed()).toBe(false);
    await fireEvent.press(screen.getByText("Create account and continue"));
    expect(screen.getByText(authCopy.errors.termsRequired)).toBeTruthy();
    expect(signUp).not.toHaveBeenCalled();
  });

  it("refuses an email whose domain doesn't exist, and offers the likely fix", async () => {
    const check = jest.spyOn(services.emailCheck, "check").mockResolvedValue({ status: "bad", reason: "no_domain", suggestion: "asha@gmail.com" });
    const signUp = jest.spyOn(services.auth, "signUp");
    await renderSignup();
    await fillForm("asha@gmial.com");
    await fireEvent.press(screen.getByText("Create account and continue"));
    await waitFor(() => expect(screen.getByText(`${verifyEmailCopy.noDomain("gmial.com")} ${verifyEmailCopy.didYouMean("asha@gmail.com")}`)).toBeTruthy());
    expect(check).toHaveBeenCalledWith("asha@gmial.com");
    expect(signUp).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText(verifyEmailCopy.useSuggestion("asha@gmail.com")));
    expect(screen.getByDisplayValue("asha@gmail.com")).toBeTruthy();
  });

  it("with email confirmation on, creates the account only after the emailed code", async () => {
    auth.__requireEmailCode(true);
    const utils = await renderSignup();
    await fillForm("asha@example.com");
    await fireEvent.press(screen.getByText("Create account and continue"));
    await waitFor(() => expect(utils.getPathname()).toBe("/verifyEmail"));
    expect(screen.getByText(verifyEmailCopy.body("asha@example.com"))).toBeTruthy();
    expect(await auth.getSession()).toBeNull();

    await fireEvent.changeText(screen.getByLabelText("6-digit code"), "000000");
    await fireEvent.press(screen.getByText(verifyEmailCopy.confirm));
    await waitFor(() => expect(screen.getByText("That code is incorrect or has expired.")).toBeTruthy());

    await fireEvent.changeText(screen.getByLabelText("6-digit code"), auth.__getPendingSignupCode("asha@example.com")!);
    await fireEvent.press(screen.getByText(verifyEmailCopy.confirm));
    await waitFor(() => expect(utils.getPathname()).toBe("/permissions"));
    expect((await auth.getSession())?.fullName).toBe("Asha Rao");
  });
});
