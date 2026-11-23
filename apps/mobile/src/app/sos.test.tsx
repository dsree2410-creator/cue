import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Appearance, Linking, StyleSheet } from "react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import SosScreen from "./sos.tsx";
import { services } from "@/services/container.ts";
import { sosCopy } from "@/copy/index.ts";
import { SpeechController } from "@/speech/SpeechController.ts";
import { lowVisionSnoozed, resetLowVisionSnooze } from "@/services/perception/visibility.ts";
import { SOS_FOCUS_INNER, SOS_FOCUS_OUTER, SOS_PANEL_BG, SOS_TEXT, contrastRatio } from "@/features/sos/sosTheme.ts";

function GuidingStub() {
  return null;
}
function HomeStub() {
  return null;
}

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
    jest.spyOn(services.emergencyContact, "listContacts").mockResolvedValueOnce([]);
    await renderSos();
    await waitFor(() => expect(screen.getByText(sosCopy.noContactExplanation)).toBeTruthy());
  });

  it("says so when the contacts can't be loaded, and Try again loads them", async () => {
    const list = jest.spyOn(services.emergencyContact, "listContacts").mockRejectedValueOnce(new Error("offline"));
    await renderSos();
    await waitFor(() => expect(screen.getByText(sosCopy.loadFailed)).toBeTruthy());
    await fireEvent.press(screen.getByText(sosCopy.tryAgain));
    await waitFor(() => expect(screen.getByTestId("sos-target")).toBeTruthy());
    expect(list.mock.calls.length).toBeGreaterThanOrEqual(2);
    list.mockRestore();
  });

  describe("several contacts, in priority order (PS7)", () => {
    const priya = { name: "Priya", relationship: "sister", phoneE164: "+919812345678", priority: 1 };
    const ravi = { name: "Ravi", relationship: "brother", phoneE164: "+919800000000", priority: 2 };
    let dialSpy: jest.SpyInstance;
    let speakSpy: jest.SpyInstance;

    beforeEach(() => {
      jest.spyOn(services.emergencyContact, "listContacts").mockResolvedValue([priya, ravi]);
      dialSpy = jest.spyOn(services.dialer, "callNumber").mockResolvedValue(undefined);
      speakSpy = jest.spyOn(SpeechController.prototype, "speak");
    });
    afterEach(() => jest.restoreAllMocks());

    /** Arms with a 2-second hold and waits out the 3-2-1 until the first call. */
    async function reachCalling(initialUrl = "/sos") {
      const utils = await renderRoute({ sos: SosScreen, home: HomeStub, guiding: GuidingStub }, { initialUrl });
      await waitFor(() => expect(screen.getByText("Hold to call Priya")).toBeTruthy());
      await holdFor(sosCopy.holdDurationMs + 50);
      await releaseHold();
      await waitFor(() => expect(screen.getByText("Calling Priya")).toBeTruthy(), { timeout: 5000 });
      return utils;
    }

    async function doubleTap() {
      const target = screen.getByTestId("sos-target");
      await fireEvent.press(target);
      await fireEvent.press(target);
    }

    it("calls priority 1 first; a double-tap calls the next; then says there are no more", async () => {
      await reachCalling();
      expect(dialSpy).toHaveBeenCalledTimes(1);
      expect(dialSpy).toHaveBeenLastCalledWith(priya.phoneE164);
      expect(screen.getByText(`${sosCopy.calling.next("Ravi")} ${sosCopy.calling.leave("home")}`)).toBeTruthy();

      await doubleTap();
      await waitFor(() => expect(screen.getByText("Calling Ravi")).toBeTruthy());
      expect(dialSpy).toHaveBeenLastCalledWith(ravi.phoneE164);
      expect(speakSpy).toHaveBeenCalledWith(sosCopy.spokenCallingPriority("Ravi", 2), { priority: "emergency" });
      expect(screen.getByText(`${sosCopy.calling.noMore} ${sosCopy.calling.leave("home")}`)).toBeTruthy();

      await doubleTap();
      expect(dialSpy).toHaveBeenCalledTimes(2);
      expect(speakSpy).toHaveBeenLastCalledWith(sosCopy.spokenNoMore("home"), { priority: "emergency" });
    }, 15000);

    it("before any call, a double-tap switches who will be called, without dialling (PS8)", async () => {
      await renderRoute({ sos: SosScreen, home: HomeStub, guiding: GuidingStub }, { initialUrl: "/sos" });
      await waitFor(() => expect(screen.getByText("Hold to call Priya")).toBeTruthy());
      expect(screen.getByText(sosCopy.selection.line(1, 2, "Ravi"))).toBeTruthy();

      await doubleTap();
      await waitFor(() => expect(screen.getByText("Hold to call Ravi")).toBeTruthy());
      expect(speakSpy).toHaveBeenLastCalledWith(sosCopy.spokenSelected("Ravi", 2), { priority: "emergency" });
      expect(screen.getByText(sosCopy.selection.line(2, 2, "Priya"))).toBeTruthy();
      expect(dialSpy).not.toHaveBeenCalled();

      // Arming now calls Ravi, not priority 1.
      await holdFor(sosCopy.holdDurationMs + 50);
      await releaseHold();
      await waitFor(() => expect(screen.getByText("Calling Ravi in 3")).toBeTruthy());
      await waitFor(() => expect(dialSpy).toHaveBeenCalledWith(ravi.phoneE164), { timeout: 5000 });
      expect(dialSpy).toHaveBeenCalledTimes(1);
      // Ravi was the last contact, so during the call there is no "next".
      expect(screen.getByText(`${sosCopy.calling.noMore} ${sosCopy.calling.leave("home")}`)).toBeTruthy();
    }, 15000);

    it("switching wraps back to priority 1 after the last contact", async () => {
      await renderRoute({ sos: SosScreen, home: HomeStub, guiding: GuidingStub }, { initialUrl: "/sos" });
      await waitFor(() => expect(screen.getByText("Hold to call Priya")).toBeTruthy());
      await doubleTap();
      await waitFor(() => expect(screen.getByText("Hold to call Ravi")).toBeTruthy());
      await sleep(500);
      await doubleTap();
      await waitFor(() => expect(screen.getByText("Hold to call Priya")).toBeTruthy());
    });

    it("lifting the finger after a completed hold is not a tap", async () => {
      await renderRoute({ sos: SosScreen, home: HomeStub, guiding: GuidingStub }, { initialUrl: "/sos" });
      await waitFor(() => expect(screen.getByText("Hold to call Priya")).toBeTruthy());
      await holdFor(sosCopy.holdDurationMs + 50);
      await releaseHold();
      // The press that follows the release, then one real tap: not a double-tap.
      const target = screen.getByTestId("sos-target");
      await fireEvent.press(target);
      await fireEvent.press(target);
      expect(screen.getByText(/Calling Priya in [123]/)).toBeTruthy();
    }, 10000);

    it("offers 'switch to the next contact' as a screen-reader action before the call", async () => {
      await renderRoute({ sos: SosScreen, home: HomeStub, guiding: GuidingStub }, { initialUrl: "/sos" });
      await waitFor(() => expect(screen.getByText("Hold to call Priya")).toBeTruthy());
      const target = screen.getByTestId("sos-target");
      expect(target.props.accessibilityActions).toEqual([{ name: "nextContact", label: sosCopy.selection.action("Ravi") }]);
      await fireEvent(target, "accessibilityAction", { nativeEvent: { actionName: "nextContact" } });
      await waitFor(() => expect(screen.getByText("Hold to call Ravi")).toBeTruthy());
      expect(dialSpy).not.toHaveBeenCalled();
    });

    it("single taps far apart do not call the next contact", async () => {
      await reachCalling();
      const target = screen.getByTestId("sos-target");
      await fireEvent.press(target);
      await sleep(500);
      await fireEvent.press(target);
      expect(dialSpy).toHaveBeenCalledTimes(1);
    }, 15000);

    it("a 3-second hold after the call goes back home when SOS came from Home", async () => {
      const utils = await reachCalling();
      await holdFor(2200);
      await releaseHold();
      expect(utils.getPathname()).toBe("/sos"); // 2 seconds is not enough while calling
      await holdFor(3050);
      await waitFor(() => expect(utils.getPathname()).toBe("/home"));
      expect(speakSpy).toHaveBeenCalledWith(sosCopy.spokenLeaving("home"), { priority: "emergency" });
    }, 20000);

    it("a 3-second hold after the call goes back to navigation when SOS came from Guiding", async () => {
      const utils = await reachCalling("/sos?placeId=office");
      expect(screen.getByText(`${sosCopy.calling.next("Ravi")} ${sosCopy.calling.leave("navigation")}`)).toBeTruthy();
      await holdFor(3050);
      await waitFor(() => expect(utils.getPathname()).toBe("/guiding"));
      expect(utils.getSearchParams()).toMatchObject({ placeId: "office" });
    }, 20000);

    it("offers 'call next' and 'go back' as screen-reader actions while calling", async () => {
      const utils = await reachCalling();
      const target = screen.getByTestId("sos-target");
      expect(target.props.accessibilityActions.map((a: { name: string }) => a.name)).toEqual(["callNext", "leave"]);
      await fireEvent(target, "accessibilityAction", { nativeEvent: { actionName: "callNext" } });
      expect(dialSpy).toHaveBeenLastCalledWith(ravi.phoneE164);
      await fireEvent(screen.getByTestId("sos-target"), "accessibilityAction", { nativeEvent: { actionName: "leave" } });
      await waitFor(() => expect(utils.getPathname()).toBe("/home"));
    }, 15000);

    it("on returning from the phone's dialer, says what the user can do next", async () => {
      let onAppState: ((state: "active" | "background" | "inactive") => void) | undefined;
      jest.spyOn(services.appLifecycle, "addStateListener").mockImplementation((cb) => {
        onAppState = cb;
        return () => {};
      });
      await reachCalling();
      await act(async () => onAppState?.("background"));
      await act(async () => onAppState?.("active"));
      expect(speakSpy).toHaveBeenLastCalledWith(sosCopy.spokenBackInCue("Ravi", "home"), { priority: "emergency" });
    }, 15000);
  });

  describe("opened by Guiding because the camera can't see (PS6)", () => {
    function renderLowVision() {
      return renderRoute({ sos: SosScreen, guiding: GuidingStub, home: HomeStub }, { initialUrl: "/sos?reason=low-vision&placeId=home" });
    }

    let speakSpy: jest.SpyInstance;
    beforeEach(() => {
      resetLowVisionSnooze();
      // The test speech engine never reports "finished"; finish each line at once.
      speakSpy = jest.spyOn(SpeechController.prototype, "speak").mockImplementation((_text, options) => options?.onDone?.());
    });
    afterEach(() => jest.restoreAllMocks());

    it("warns first, then counts down to calling the contact on its own", async () => {
      await renderLowVision();
      await waitFor(() => expect(screen.getByText("Calling Priya in 10")).toBeTruthy());
      const spoken = speakSpy.mock.calls.map(([text]) => text);
      expect(spoken).toEqual([sosCopy.lowVision.spokenWarning("Priya"), sosCopy.lowVision.spokenCountdown("Priya", 10)]);
      expect(screen.getByText(sosCopy.holdLabel.counting)).toBeTruthy();
    });

    it("a 2-second hold anywhere cancels the call and returns to navigation", async () => {
      const callSpy = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
      const utils = await renderLowVision();
      await waitFor(() => expect(screen.getByText("Calling Priya in 10")).toBeTruthy());
      // Cancels as soon as the 2 seconds are up, while the finger is still down.
      await holdFor(sosCopy.holdDurationMs + 50);
      await waitFor(() => expect(utils.getPathname()).toBe("/guiding"));
      expect(utils.getSearchParams()).toMatchObject({ placeId: "home" });
      expect(speakSpy).toHaveBeenCalledWith(sosCopy.lowVision.spokenCancelled, { priority: "emergency" });
      expect(lowVisionSnoozed()).toBe(true);
      expect(callSpy).not.toHaveBeenCalled();
    }, 10000);

    it("a quick tap does not cancel", async () => {
      const utils = await renderLowVision();
      await waitFor(() => expect(screen.getByText("Calling Priya in 10")).toBeTruthy());
      await holdFor(200);
      await releaseHold();
      await sleep(300);
      expect(utils.getPathname()).toBe("/sos");
    });

    it("with no emergency contact, says so and goes back to navigation", async () => {
      jest.spyOn(services.emergencyContact, "listContacts").mockResolvedValueOnce([]);
      const utils = await renderLowVision();
      await waitFor(() => expect(utils.getPathname()).toBe("/guiding"));
      expect(speakSpy).toHaveBeenCalledWith(sosCopy.lowVision.spokenNoContact, { priority: "emergency" });
    });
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
      jest.spyOn(services.emergencyContact, "listContacts").mockResolvedValueOnce([]);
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
