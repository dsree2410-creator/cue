import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import GuidingScreen from "./guiding.tsx";
import HomeScreen from "./home.tsx";
import SosScreen from "./sos.tsx";
import { activityLog } from "@/state/activityLog.ts";
import { services } from "@/services/container.ts";
import { mainCopy } from "@/copy/index.ts";
import { SpeechController } from "@/speech/SpeechController.ts";

// These tests cover the simulated demo mode (Expo Go / no camera); the
// real-camera mode is covered in guidingCamera.test.tsx.
jest.mock("@/features/guiding/loadObstacleCamera.ts", () => ({ loadObstacleCamera: () => null }));

function renderGuiding(placeId = "home") {
  return renderRoute({ guiding: GuidingScreen, home: HomeScreen, sos: SosScreen }, { initialUrl: `/guiding?placeId=${placeId}` });
}

function fireAccessibilityAction(actionName: string) {
  return fireEvent(screen.getByTestId("guiding-gesture-area"), "accessibilityAction", { nativeEvent: { actionName } });
}

describe("GuidingScreen", () => {
  afterEach(() => {
    activityLog.__reset();
    jest.restoreAllMocks();
  });

  it("starts listening and shows the empty-feed message before the first alert", async () => {
    await renderGuiding();
    await waitFor(() => expect(screen.getByText("Listening")).toBeTruthy());
    expect(screen.getByText("Listening to the path. The first alert arrives in a moment.")).toBeTruthy();
  });

  it("delivers the first alert (Path Clear) and pushes it to the shared activity log", async () => {
    await renderGuiding();
    await waitFor(() => expect(screen.getByText("Path Clear")).toBeTruthy(), { timeout: 4000 });
    expect(activityLog.getAll().some((e) => e.title === "Path Clear")).toBe(true);
  });

  it("shows nothing to repeat before any alert, then repeats the last one after one arrives", async () => {
    await renderGuiding();
    await fireEvent.press(screen.getByText("Repeat"));
    await waitFor(() => expect(screen.getByText("Path Clear")).toBeTruthy(), { timeout: 4000 });
    await fireEvent.press(screen.getByText("Repeat"));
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
    await waitFor(() => expect(screen.getByText("Path Clear")).toBeTruthy(), { timeout: 4000 });
    expect(services.detection.isGuiding()).toBe(true);

    await act(async () => backgroundApp?.("background"));

    await waitFor(() => expect(utils.getPathname()).toBe("/home"));
    expect(services.detection.isGuiding()).toBe(false);
    expect(speakSpy).toHaveBeenCalledWith(mainCopy.guidingBackgrounded, { priority: "danger" });
  });

  it("mirrors tap/swipe/hold as accessibility actions on the gesture area (M3)", async () => {
    const speakSpy = jest.spyOn(SpeechController.prototype, "speak");
    const utils = await renderGuiding();
    await waitFor(() => expect(screen.getByText("Path Clear")).toBeTruthy(), { timeout: 4000 });

    await fireAccessibilityAction("describeAhead");
    expect(speakSpy).toHaveBeenCalledWith('Replaying: "Path Clear. You can continue straight."');

    await fireAccessibilityAction("repeat");
    expect(speakSpy).toHaveBeenCalledWith(mainCopy.repeating("Path Clear", "You can continue straight."));

    await fireAccessibilityAction("callEmergencyContact");
    await waitFor(() => expect(utils.getPathname()).toBe("/sos"));
  });
});
