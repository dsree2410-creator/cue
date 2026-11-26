import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import DetectScreen from "./detect.tsx";
import HomeScreen from "./home.tsx";
import SosScreen from "./sos.tsx";
import { services } from "@/services/container.ts";
import { mainCopy } from "@/copy/index.ts";
import { SpeechController } from "@/speech/SpeechController.ts";
import { activityLog } from "@/state/activityLog.ts";
import { resetLowVisionSnooze } from "@/services/perception/visibility.ts";
import type { ObstacleCameraProps } from "@/features/guiding/ObstacleCamera.tsx";

// "Detect obstacles" from Home (2026-11-23): Guiding's camera without a destination.
let cameraProps: ObstacleCameraProps | null = null;
jest.mock("@/features/guiding/loadObstacleCamera.ts", () => ({
  loadObstacleCamera: () =>
    function FakeObstacleCamera(props: ObstacleCameraProps) {
      cameraProps = props;
      return null;
    },
}));

function renderDetect() {
  return renderRoute({ detect: DetectScreen, home: HomeScreen, sos: SosScreen }, { initialUrl: "/detect" });
}

describe("Detect obstacles (no destination)", () => {
  beforeEach(() => {
    cameraProps = null;
    resetLowVisionSnooze();
    jest.spyOn(services.permissions, "getCameraStatus").mockResolvedValue("granted");
  });
  afterEach(() => {
    activityLog.__reset();
    jest.restoreAllMocks();
  });

  it("opens from Home's Detect obstacles button", async () => {
    const utils = await renderRoute({ home: HomeScreen, detect: DetectScreen }, { initialUrl: "/home" });
    await fireEvent.press(screen.getByText(mainCopy.detectButton));
    await waitFor(() => expect(utils.getPathname()).toBe("/detect"));
  });

  it("runs the camera and speaks obstacles, with no route, places or GPS", async () => {
    const places = jest.spyOn(services.places, "listPlaces");
    const gps = jest.spyOn(services.locationProvider, "watchPosition");
    const speak = jest.spyOn(SpeechController.prototype, "speak");
    const alert = jest.spyOn(SpeechController.prototype, "speakAlert");
    await renderDetect();
    await waitFor(() => expect(cameraProps).not.toBeNull());
    await waitFor(() => expect(speak).toHaveBeenCalledWith(mainCopy.detectGoing, expect.anything()));
    await act(async () => cameraProps!.onObstacle({ kind: "obstacle", label: "Chair", direction: "ahead", guidance: { kind: "blocked", distanceFeet: 4 } }));
    expect(alert).toHaveBeenCalled();
    expect(places).not.toHaveBeenCalled();
    expect(gps).not.toHaveBeenCalled();
    expect(screen.getByText(mainCopy.detectStatus)).toBeTruthy();
  });

  it("a dark room is said out loud, but never starts an emergency call", async () => {
    const speak = jest.spyOn(SpeechController.prototype, "speak");
    const utils = await renderDetect();
    await waitFor(() => expect(cameraProps).not.toBeNull());
    for (let i = 0; i < 10; i++) {
      await act(async () => cameraProps!.onVisibility?.({ visibility: "dark", meanLuma: 8, spread: 3 } as const, 1000 * i));
    }
    await waitFor(() => expect(speak).toHaveBeenCalledWith(mainCopy.detectTooDark, expect.anything()));
    expect(utils.getPathname()).toBe("/detect");
  });

  it("Stop stops at once: waiting alerts are dropped, later frames aren't spoken, then Home", async () => {
    const cancel = jest.spyOn(SpeechController.prototype, "cancelAutomatic");
    const alert = jest.spyOn(SpeechController.prototype, "speakAlert");
    const speak = jest.spyOn(SpeechController.prototype, "speak");
    const utils = await renderDetect();
    await waitFor(() => expect(cameraProps).not.toBeNull());
    const lastCamera = cameraProps!;
    await fireEvent.press(screen.getByText("Stop"));
    expect(cancel).toHaveBeenCalled();
    expect(speak).toHaveBeenCalledWith(mainCopy.detectStopped, expect.anything());
    // A frame that was still being processed when Stop was pressed.
    await act(async () => lastCamera.onObstacle({ kind: "obstacle", label: "Chair", direction: "ahead" }));
    expect(alert).not.toHaveBeenCalled();
    await waitFor(() => expect(utils.getPathname()).toBe("/home"));
  });
});
