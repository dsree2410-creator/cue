import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Linking } from "react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import SosScreen from "./sos.tsx";
import { services } from "@/services/container.ts";
import { sosCopy } from "@/copy/index.ts";

function renderSos() {
  return renderRoute({ sos: SosScreen }, { initialUrl: "/sos" });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function holdFor(ms: number) {
  const target = screen.getByTestId("sos-target");
  await fireEvent(target, "pressIn");
  await sleep(ms);
}

async function releaseHold() {
  const target = screen.getByTestId("sos-target");
  await fireEvent(target, "pressOut");
}

describe("SosScreen", () => {
  it("shows the hold-to-call prompt for the seeded emergency contact", async () => {
    await renderSos();
    await waitFor(() => expect(screen.getByText("Hold to call Priya")).toBeTruthy());
    expect(screen.getByText(sosCopy.detail.idle)).toBeTruthy();
    expect(screen.getByText(sosCopy.holdLabel.idleOrArmed)).toBeTruthy();
  });

  it("does nothing on a quick tap (release before the hold completes)", async () => {
    await renderSos();
    await waitFor(() => expect(screen.getByText("Hold to call Priya")).toBeTruthy());
    await holdFor(300);
    await releaseHold();
    await sleep(sosCopy.holdDurationMs);
    expect(screen.getByText("Hold to call Priya")).toBeTruthy();
  });

  it("arms after a 2-second hold and starts the 3-2-1 countdown", async () => {
    await renderSos();
    await waitFor(() => expect(screen.getByText("Hold to call Priya")).toBeTruthy());
    await holdFor(sosCopy.holdDurationMs + 50);
    await releaseHold();
    await waitFor(() => expect(screen.getByText("Calling Priya in 3")).toBeTruthy());
  }, 10000);

  it("calls the contact once the countdown reaches zero", async () => {
    const callSpy = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    await renderSos();
    await waitFor(() => expect(screen.getByText("Hold to call Priya")).toBeTruthy());
    await holdFor(sosCopy.holdDurationMs + 50);
    await releaseHold();
    await waitFor(() => expect(screen.getByText("Calling Priya in 3")).toBeTruthy());

    await waitFor(() => expect(screen.getByText("Calling Priya")).toBeTruthy(), { timeout: 5000 });
    expect(screen.getByText(sosCopy.holdLabel.calling)).toBeTruthy();
    await waitFor(() => expect(callSpy).toHaveBeenCalledWith("tel:+919812345678"));
    callSpy.mockRestore();
  }, 10000);

  it("a quick tap during the countdown does not cancel it", async () => {
    await renderSos();
    await waitFor(() => expect(screen.getByText("Hold to call Priya")).toBeTruthy());
    await holdFor(sosCopy.holdDurationMs + 50);
    await releaseHold();
    await waitFor(() => expect(screen.getByText("Calling Priya in 3")).toBeTruthy());

    await holdFor(200);
    await releaseHold();
    await sleep(300);
    expect(screen.getByText(/Calling Priya in [23]/)).toBeTruthy();
  }, 10000);

  it("cancels the countdown after another 2-second hold", async () => {
    await renderSos();
    await waitFor(() => expect(screen.getByText("Hold to call Priya")).toBeTruthy());
    await holdFor(sosCopy.holdDurationMs + 50);
    await releaseHold();
    await waitFor(() => expect(screen.getByText("Calling Priya in 3")).toBeTruthy());

    await holdFor(sosCopy.holdDurationMs + 50);
    await releaseHold();
    await waitFor(() => expect(screen.getByText("Hold to call Priya")).toBeTruthy());
  }, 10000);

  it("explains that SOS needs a contact when none is set", async () => {
    const original = await services.emergencyContact.getContact();
    jest.spyOn(services.emergencyContact, "getContact").mockResolvedValueOnce(null);
    await renderSos();
    await waitFor(() => expect(screen.getByText(sosCopy.noContactExplanation)).toBeTruthy());
    jest.spyOn(services.emergencyContact, "getContact").mockResolvedValue(original);
  });
});
