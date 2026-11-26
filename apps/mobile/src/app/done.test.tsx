import { fireEvent, screen } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import DoneScreen from "./done.tsx";
import SigninScreen from "./signin.tsx";
import { authCopy } from "@/copy/index.ts";

function renderDone() {
  return renderRoute({ done: DoneScreen, signin: SigninScreen }, { initialUrl: "/done" });
}

describe("DoneScreen", () => {
  it("shows the safe password-changed confirmation", async () => {
    await renderDone();
    expect(screen.getByText(authCopy.alertTitles.passwordChanged)).toBeTruthy();
    expect(screen.getByText(authCopy.passwordChangedDetail)).toBeTruthy();
  });

  it("navigates to sign in", async () => {
    const utils = await renderDone();
    await fireEvent.press(screen.getByText("Sign in"));
    expect(utils.getPathname()).toBe("/signin");
  });
});
