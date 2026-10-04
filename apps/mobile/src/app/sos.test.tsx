import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Appearance, Linking, StyleSheet } from "react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import SosScreen from "./sos.tsx";
import { services } from "@/services/container.ts";
import { sosCopy } from "@/copy/index.ts";
import { SOS_FOCUS_INNER, SOS_FOCUS_OUTER, SOS_PANEL_BG, SOS_TEXT, contrastRatio } from "@/features/sos/sosTheme.ts";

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

  // Regression guard for the "Emergency screen renders white" bug: the panel had
  // white text and a white ring but no background colour of its own, so it drew
  // white on the off-white page (1.06:1). These tests fail if that returns.
  describe("red panel", () => {
    it("paints the full panel red — a missing background fails here", async () => {
      await renderSos();
      await waitFor(() => expect(screen.getByText("Hold to call Priya")).toBeTruthy());
      const style = StyleSheet.flatten(screen.getByTestId("sos-target").props.style);
      expect(style.backgroundColor).toBe(SOS_PANEL_BG);
      expect(style.flex).toBe(1);
    });

    it("keeps every colour used for text at 4.5:1 or better against the panel", () => {
      expect(contrastRatio(SOS_TEXT, SOS_PANEL_BG)).toBeGreaterThanOrEqual(4.5);
      // The phone icon sits on the white disc, in the panel colour.
      expect(contrastRatio(SOS_PANEL_BG, SOS_TEXT)).toBeGreaterThanOrEqual(4.5);
      // The focus ring's amber sits against its navy inner line.
      expect(contrastRatio(SOS_FOCUS_OUTER, SOS_FOCUS_INNER)).toBeGreaterThanOrEqual(4.5);
    });

    it("uses the panel colour for the no-contact state too", async () => {
      jest.spyOn(services.emergencyContact, "getContact").mockResolvedValueOnce(null);
      await renderSos();
      await waitFor(() => expect(screen.getByText(sosCopy.noContactExplanation)).toBeTruthy());
      const style = StyleSheet.flatten(screen.getByTestId("sos-panel-empty").props.style);
      expect(style.backgroundColor).toBe(SOS_PANEL_BG);
    });

    it("does not depend on the system colour scheme", async () => {
      jest.spyOn(Appearance, "getColorScheme").mockReturnValue("dark");
      await renderSos();
      await waitFor(() => expect(screen.getByText("Hold to call Priya")).toBeTruthy());
      expect(StyleSheet.flatten(screen.getByTestId("sos-target").props.style).backgroundColor).toBe(SOS_PANEL_BG);
    });

    it("shows the amber focus ring only while the panel has focus", async () => {
      await renderSos();
      await waitFor(() => expect(screen.getByText("Hold to call Priya")).toBeTruthy());
      expect(screen.queryByTestId("sos-focus-ring")).toBeNull();
      await fireEvent(screen.getByTestId("sos-target"), "focus");
      const ring = screen.getByTestId("sos-focus-ring");
      expect(StyleSheet.flatten(ring.props.style).borderColor).toBe(SOS_FOCUS_OUTER);
      await fireEvent(screen.getByTestId("sos-target"), "blur");
      expect(screen.queryByTestId("sos-focus-ring")).toBeNull();
    });
  });
});
