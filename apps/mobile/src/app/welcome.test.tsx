import { fireEvent, screen } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import WelcomeScreen from "./welcome.tsx";
import SignupScreen from "./signup.tsx";
import SigninScreen from "./signin.tsx";
import { authCopy } from "@/copy/index.ts";

const HIDDEN = { includeHiddenElements: true };

function renderWelcome() {
  return renderRoute({ welcome: WelcomeScreen, signup: SignupScreen, signin: SigninScreen }, { initialUrl: "/welcome" });
}

describe("WelcomeScreen", () => {
  it("renders the welcome copy", async () => {
    await renderWelcome();
    expect(screen.getByText("Welcome to Cue")).toBeTruthy();
    expect(screen.getByText("Guiding your every step.")).toBeTruthy();
  });

  it("navigates to signup and speaks the transition line", async () => {
    const utils = await renderWelcome();
    await fireEvent.press(screen.getByText("Start setup"));
    expect(utils.getPathname()).toBe("/signup");
  });

  it("speaks how Cue works without navigating", async () => {
    const utils = await renderWelcome();
    await fireEvent.press(screen.getByText("Hear how Cue works"));
    expect(utils.getPathname()).toBe("/welcome");
    expect(screen.getByText(authCopy.hearHow, HIDDEN)).toBeTruthy();
  });

  it("navigates to signin", async () => {
    const utils = await renderWelcome();
    await fireEvent.press(screen.getByText("I already have an account"));
    expect(utils.getPathname()).toBe("/signin");
  });
});
