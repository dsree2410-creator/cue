import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import ForgotScreen from "./forgot.tsx";
import SentScreen from "./sent.tsx";
import SigninScreen from "./signin.tsx";
import { authCopy } from "@/copy/index.ts";
import { services } from "@/services/container.ts";
import { MockAuthService } from "@/test/fakes/authService.ts";

const auth = services.auth as unknown as MockAuthService;
auth.__setLatencyMs(0);

function renderForgot() {
  return renderRoute({ forgot: ForgotScreen, sent: SentScreen, signin: SigninScreen }, { initialUrl: "/forgot" });
}

beforeEach(() => auth.__reset());

describe("ForgotScreen", () => {
  it("rejects an invalid email", async () => {
    await renderForgot();
    await fireEvent.changeText(screen.getByLabelText("Email"), "not-an-email");
    await fireEvent.press(screen.getByText("Send the code"));
    expect(screen.getByText(authCopy.errors.emailOnAccount)).toBeTruthy();
  });

  it("sends the code and moves to the sent screen with the email carried over", async () => {
    const utils = await renderForgot();
    await fireEvent.changeText(screen.getByLabelText("Email"), "asha.kumar@gmail.com");
    await fireEvent.press(screen.getByText("Send the code"));
    await waitFor(() => expect(utils.getPathname()).toBe("/sent"));
    expect(screen.getByText(/asha\.kumar@gmail\.com/)).toBeTruthy();
  });

  it("navigates back to sign in", async () => {
    const utils = await renderForgot();
    await fireEvent.press(screen.getByText("Back to sign in"));
    expect(utils.getPathname()).toBe("/signin");
  });
});
