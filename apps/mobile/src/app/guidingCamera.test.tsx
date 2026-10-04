import { act, screen, waitFor, fireEvent } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import GuidingScreen from "./guiding.tsx";
import HomeScreen from "./home.tsx";
import { activityLog } from "@/state/activityLog.ts";
import { services } from "@/services/container.ts";
import { mainCopy } from "@/copy/index.ts";
import { SpeechController } from "@/speech/SpeechController.ts";
import type { ObstacleCameraProps } from "@/features/guiding/ObstacleCamera.tsx";
import { toSeenObjects } from "@/services/perception/obstacles.ts";

// The real ObstacleCamera needs a phone (camera + on-device model). This
// stands in for it so the Guiding screen's camera mode can be exercised:
// tests drive its callbacks exactly as the real capture loop would.
let cameraProps: ObstacleCameraProps | null = null;
jest.mock("@/features/guiding/loadObstacleCamera.ts", () => ({
  loadObstacleCamera: () =>
    function FakeObstacleCamera(props: ObstacleCameraProps) {
      cameraProps = props;
      return null;
    },
}));

function renderGuiding() {
  return renderRoute({ guiding: GuidingScreen, home: HomeScreen }, { initialUrl: "/guiding?placeId=home" });
}

function fireAccessibilityAction(actionName: string) {
  return fireEvent(screen.getByTestId("guiding-gesture-area"), "accessibilityAction", { nativeEvent: { actionName } });
}

describe("GuidingScreen with the real camera", () => {
  beforeEach(() => {
    cameraProps = null;
    jest.spyOn(services.permissions, "getCameraStatus").mockResolvedValue("granted");
  });
  afterEach(() => {
    activityLog.__reset();
    jest.restoreAllMocks();
  });

  it("uses the camera instead of the scripted demo", async () => {
    const startSpy = jest.spyOn(services.detection, "startGuiding");
    await renderGuiding();
    await waitFor(() => expect(cameraProps).not.toBeNull());
    expect(startSpy).not.toHaveBeenCalled();
    expect(screen.getByText(mainCopy.cameraWaitingHint)).toBeTruthy();
  });

  it("shows model download progress, then announces the camera once ready", async () => {
    const speakSpy = jest.spyOn(SpeechController.prototype, "speak");
    await renderGuiding();
    await waitFor(() => expect(cameraProps).not.toBeNull());
    await act(async () => cameraProps!.onStatus?.({ kind: "loading", progress: 0.42 }));
    expect(screen.getByText(mainCopy.cameraLoading(42))).toBeTruthy();
    await act(async () => cameraProps!.onStatus?.({ kind: "ready" }));
    await act(async () => cameraProps!.onStatus?.({ kind: "ready" }));
    expect(speakSpy.mock.calls.filter(([text]) => text === mainCopy.cameraOn)).toHaveLength(1);
  });

  it("speaks and logs a real obstacle with no invented distance", async () => {
    const alertSpy = jest.spyOn(SpeechController.prototype, "speakAlert");
    await renderGuiding();
    await waitFor(() => expect(cameraProps).not.toBeNull());
    await act(async () => cameraProps!.onObstacle({ kind: "obstacle", label: "Chair", direction: "left" }));
    expect(screen.getByText("Obstacle Ahead")).toBeTruthy();
    expect(screen.getByText("Chair ahead, on your left.")).toBeTruthy();
    expect(alertSpy).toHaveBeenCalled();
    expect(activityLog.getAll().some((e) => e.detail === "Chair ahead, on your left.")).toBe(true);
  });

  it("answers 'what's in front of me' from the latest camera frame", async () => {
    const speakSpy = jest.spyOn(SpeechController.prototype, "speak");
    await renderGuiding();
    await waitFor(() => expect(cameraProps).not.toBeNull());

    await fireAccessibilityAction("describeAhead");
    expect(speakSpy).toHaveBeenLastCalledWith(mainCopy.cameraStarting);

    const seen = toSeenObjects(
      [
        { label: "bottle", confidence: 0.9, box: { xmin: 180, ymin: 250, xmax: 300, ymax: 400 } },
        { label: "chair", confidence: 0.7, box: { xmin: 10, ymin: 200, xmax: 110, ymax: 400 } },
      ],
      480,
      640,
    );
    await act(async () => cameraProps!.onFrame?.(seen, Date.now()));
    await fireAccessibilityAction("describeAhead");
    expect(speakSpy).toHaveBeenLastCalledWith("I can see: Bottle, straight ahead, about 2 feet; Chair, on your left, about 7 feet.");

    await act(async () => cameraProps!.onFrame?.([], Date.now()));
    await fireAccessibilityAction("describeAhead");
    expect(speakSpy).toHaveBeenLastCalledWith(mainCopy.nothingRecognised);
  });

  it("shows what the camera sees on every frame, hazard or not", async () => {
    await renderGuiding();
    await waitFor(() => expect(cameraProps).not.toBeNull());
    await act(async () => cameraProps!.onStatus?.({ kind: "ready" }));
    expect(screen.queryByTestId("guiding-camera-seen")).toBeNull();

    const seen = toSeenObjects([{ label: "laptop", confidence: 0.8, box: { xmin: 400, ymin: 100, xmax: 470, ymax: 200 } }], 480, 640);
    await act(async () => cameraProps!.onFrame?.(seen, Date.now()));
    expect(screen.getByText("Camera sees: Laptop, on your right, about 3 feet.")).toBeTruthy();

    await act(async () => cameraProps!.onFrame?.([], Date.now()));
    expect(screen.getByText(mainCopy.cameraSeesNothing)).toBeTruthy();
  });

  it("tells the user to use their cane if the camera fails", async () => {
    const speakSpy = jest.spyOn(SpeechController.prototype, "speak");
    await renderGuiding();
    await waitFor(() => expect(cameraProps).not.toBeNull());
    await act(async () => cameraProps!.onStatus?.({ kind: "error", message: "boom" }));
    expect(speakSpy).toHaveBeenCalledWith(mainCopy.cameraFailed, { priority: "danger" });
    expect(screen.getByTestId("guiding-camera-status").props.children).toContain("boom");
  });

  it("stops and goes home when the app is backgrounded in camera mode", async () => {
    let backgroundApp: ((state: "active" | "background" | "inactive") => void) | undefined;
    jest.spyOn(services.appLifecycle, "addStateListener").mockImplementation((cb) => {
      backgroundApp = cb;
      return () => {};
    });
    const utils = await renderGuiding();
    await waitFor(() => expect(cameraProps).not.toBeNull());
    await act(async () => backgroundApp?.("background"));
    await waitFor(() => expect(utils.getPathname()).toBe("/home"));
  });

  it("falls back to the demo when camera permission is refused", async () => {
    jest.spyOn(services.permissions, "getCameraStatus").mockResolvedValue("denied");
    jest.spyOn(services.permissions, "requestCamera").mockResolvedValue("denied");
    const startSpy = jest.spyOn(services.detection, "startGuiding");
    await renderGuiding();
    await waitFor(() => expect(startSpy).toHaveBeenCalled());
    expect(cameraProps).toBeNull();
  });
});
