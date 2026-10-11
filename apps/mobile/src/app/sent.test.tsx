import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import SentScreen from "./sent.tsx";
import ForgotScreen from "./forgot.tsx";
import ResetScreen from "./reset.tsx";
import { authCopy } from "@/copy/index.ts";
import { services } from "@/services/container.ts";
import { MockAuthService } from "@/test/fakes/authService.ts";

const auth = services.auth as unknown as MockAuthService;
auth.__setLatencyMs(0);

async function renderSentWithPendingCode() {
  await auth.sendRecoveryCode("asha.kumar@gmail.com");
  const code = auth.__getPendingRecoveryCode()!;
  const utils = await renderRoute({ sent: SentScreen, forgot: ForgotScreen, reset: ResetScreen }, { initialUrl: "/sent?email=asha.kumar%40gmail.com" });
  return { ...utils, code };
}

beforeEach(() => auth.__reset());

describe("SentScreen", () => {
  it("shows the email the code was sent to", async () => {
    await renderSentWithPendingCode();
    expect(screen.getByText(/asha\.kumar@gmail\.com/)).toBeTruthy();
  });

  it("rejects an incomplete code", async () => {
    await renderSentWithPendingCode();
    await fireEvent.changeText(screen.getByLabelText("6-digit code"), "123");
    await fireEvent.press(screen.getByText("Verify the code"));
    expect(screen.getByText(authCopy.errors.codeIncomplete)).toBeTruthy();
  });

  it("rejects a wrong 6-digit code with the backend's own message", async () => {
    await renderSentWithPendingCode();
    await fireEvent.changeText(screen.getByLabelText("6-digit code"), "000001");
    await fireEvent.press(screen.getByText("Verify the code"));
    await waitFor(() => expect(screen.getByText("That code is incorrect or has expired.")).toBeTruthy());
  });

  it("accepts the correct code and moves to reset", async () => {
    const { getPathname, code } = await renderSentWithPendingCode();
    await fireEvent.changeText(screen.getByLabelText("6-digit code"), code);
    await fireEvent.press(screen.getByText("Verify the code"));
    await waitFor(() => expect(getPathname()).toBe("/reset"));
  });

  it("strips non-digits and caps the code at 6 characters", async () => {
    await renderSentWithPendingCode();
    await fireEvent.changeText(screen.getByLabelText("6-digit code"), "12a3456789");
    expect(screen.getByDisplayValue("123456")).toBeTruthy();
  });

  it("resends the code, flips the button label for a while, and shows the resent status", async () => {
    await renderSentWithPendingCode();
    await fireEvent.press(screen.getByText("Resend the code"));
    await waitFor(() => expect(screen.getByText(authCopy.resendLabel.justResent)).toBeTruthy());
    expect(screen.getByText(authCopy.codeStatus.resentTitle)).toBeTruthy();
  });
});
