import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import GuidingScreen from "./guiding.tsx";
import HomeScreen from "./home.tsx";
import SosScreen from "./sos.tsx";
import { activityLog } from "@/state/activityLog.ts";
import { services } from "@/services/container.ts";
import { mainCopy } from "@/copy/index.ts";
import { SpeechController } from "@/speech/SpeechController.ts";

// Without a camera (Expo Go, or camera permission refused) Guiding says
// obstacle detection is off — nothing is simulated in its place. The
// real-camera mode is covered in guidingCamera.test.tsx.
jest.mock("@/features/guiding/loadObstacleCamera.ts", () => ({ loadObstacleCamera: () => null }));

function renderGuiding(placeId = "home") {
  return renderRoute({ guiding: GuidingScreen, home: HomeScreen, sos: SosScreen }, { initialUrl: `/guiding?placeId=${placeId}` });
}

function fireAccessibilityAction(actionName: string) {
  return fireEvent(screen.getByTestId("guiding-gesture-area"), "accessibilityAction", { nativeEvent: { actionName } });
}

describe("GuidingScreen without a camera", () => {
  afterEach(() => {
    activityLog.__reset();
    jest.restoreAllMocks();
  });

  it("says obstacle detection is off and invents no alerts", async () => {
    const speakSpy = jest.spyOn(SpeechController.prototype, "speak");
    await renderGuiding();
    await waitFor(() => expect(speakSpy).toHaveBeenCalledWith(mainCopy.cameraUnavailable, expect.anything()));
    expect(screen.getAllByText(mainCopy.cameraUnavailable).length).toBeGreaterThan(0);
    await new Promise((r) => setTimeout(r, 1500));
    expect(screen.queryByText("Path Clear")).toBeNull();
    expect(activityLog.getAll().filter((e) => e.tone === "danger" || e.title === "Path Clear")).toEqual([]);
  });

  it("has nothing to repeat before any alert", async () => {
    const speakSpy = jest.spyOn(SpeechController.prototype, "speak");
    await renderGuiding();
    await fireEvent.press(screen.getByText("Repeat"));
    expect(speakSpy).toHaveBeenCalledWith(mainCopy.nothingToRepeat, expect.anything());
  });

  it("stops guiding and returns home when Stop is pressed", async () => {
    const utils = await renderGuiding();
    await fireEvent.press(screen.getByText("Stop"));
    await waitFor(() => expect(utils.getPathname()).toBe("/home"));
  });

  it("engages keep-awake while guiding and releases it once guiding stops (M2)", async () => {
    const activateSpy = jest.spyOn(services.keepAwake, "activate");
    const deactivateSpy = jest.spyOn(services.keepAwake, "deactivate");
    await renderGuiding();
    await waitFor(() => expect(activateSpy).toHaveBeenCalledWith("guiding"));
    await fireEvent.press(screen.getByText("Stop"));
    await waitFor(() => expect(deactivateSpy).toHaveBeenCalledWith("guiding"));
  });

  it("stops guiding, speaks a warning, and returns home when the app leaves the foreground (M2)", async () => {
    let backgroundApp: ((state: "active" | "background" | "inactive") => void) | undefined;
    jest.spyOn(services.appLifecycle, "addStateListener").mockImplementation((cb) => {
      backgroundApp = cb;
      return () => {};
    });
    const speakSpy = jest.spyOn(SpeechController.prototype, "speak");
    const utils = await renderGuiding();
    await waitFor(() => expect(speakSpy).toHaveBeenCalledWith(mainCopy.cameraUnavailable, expect.anything()));

    await act(async () => backgroundApp?.("background"));

    await waitFor(() => expect(utils.getPathname()).toBe("/home"));
    expect(speakSpy).toHaveBeenCalledWith(mainCopy.guidingBackgrounded, { priority: "danger" });
  });

  it("mirrors tap/swipe/hold as accessibility actions on the gesture area (M3)", async () => {
    const speakSpy = jest.spyOn(SpeechController.prototype, "speak");
    const utils = await renderGuiding();
    await waitFor(() => expect(speakSpy).toHaveBeenCalledWith(mainCopy.cameraUnavailable, expect.anything()));

    await fireAccessibilityAction("describeAhead");
    expect(speakSpy).toHaveBeenCalledWith(mainCopy.cameraUnavailableDescribe, expect.anything());

    await fireAccessibilityAction("repeat");
    expect(speakSpy).toHaveBeenCalledWith(mainCopy.nothingToRepeat, expect.anything());

    await fireAccessibilityAction("callEmergencyContact");
    await waitFor(() => expect(utils.getPathname()).toBe("/sos"));
  });
});
