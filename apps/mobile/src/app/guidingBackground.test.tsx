import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import GuidingScreen from "./guiding.tsx";
import HomeScreen from "./home.tsx";
import { services } from "@/services/container.ts";
import { mainCopy } from "@/copy/index.ts";
import { SpeechController } from "@/speech/SpeechController.ts";
import { activityLog } from "@/state/activityLog.ts";
import type { ObstacleCameraProps } from "@/features/guiding/ObstacleCamera.tsx";
import type { PositionFix } from "@/services/contracts/device.ts";
import { offset } from "@/services/navigation/geo.ts";

// Guiding with Cue in the background (2026-11-23): directions keep going
// through the native service (modules/cue-background, stood in for here);
// the phone camera pauses, the glasses camera would keep going.
let cameraProps: ObstacleCameraProps | null = null;
jest.mock("@/features/guiding/loadObstacleCamera.ts", () => ({
  loadObstacleCamera: () =>
    function FakeObstacleCamera(props: ObstacleCameraProps) {
      cameraProps = props;
      return null;
    },
}));

const mockStart = jest.fn(async (): Promise<boolean> => true);
let mockProblem: string | null = null;
const mockStop = jest.fn(async () => undefined);
let mockRunning = false;
jest.mock("@/services/device/backgroundGuiding.ts", () => ({
  backgroundGuiding: {
    available: true,
    isRunning: () => mockRunning,
    start: async (...a: unknown[]) => {
      mockRunning = true;
      return mockStart(...(a as []));
    },
    stop: async () => {
      mockRunning = false;
      return mockStop();
    },
    watchPosition: () => () => {},
    problem: () => mockProblem,
  },
}));

describe("Guiding in the background", () => {
  let lifecycle: ((state: "active" | "background" | "inactive") => void) | undefined;
  let sendFix: ((fix: PositionFix) => void) | null = null;

  beforeEach(() => {
    cameraProps = null;
    sendFix = null;
    mockRunning = false;
    mockStart.mockReset().mockResolvedValue(true);
    mockProblem = null;
    mockStop.mockClear();
    jest.spyOn(services.permissions, "getCameraStatus").mockResolvedValue("granted");
    jest.spyOn(services.permissions, "getLocationStatus").mockResolvedValue("granted");
    jest.spyOn(services.appLifecycle, "addStateListener").mockImplementation((cb) => {
      lifecycle = cb;
      return () => {};
    });
    jest.spyOn(services.locationProvider, "watchPosition").mockImplementation(async (onFix) => {
      sendFix = onFix;
      return () => {};
    });
    jest.spyOn(services.locationProvider, "watchHeading").mockResolvedValue(() => {});
    const home = { latitude: 12.9254, longitude: 77.5931 };
    jest.spyOn(services.walkingRouter, "getWalkingRoute").mockResolvedValue({
      distanceMeters: 300,
      durationSeconds: 240,
      warnings: [],
      steps: [{ instruction: "Head north", maneuver: "DEPART", distanceMeters: 300, path: [offset(home, 180, 300), home] }],
    });
  });
  afterEach(() => {
    activityLog.__reset();
    jest.restoreAllMocks();
  });

  async function startGuiding() {
    const utils = await renderRoute({ guiding: GuidingScreen, home: HomeScreen }, { initialUrl: "/guiding?placeId=home" });
    await waitFor(() => expect(sendFix).not.toBeNull());
    await waitFor(() => expect(cameraProps).not.toBeNull());
    await act(async () => sendFix!({ ...offset({ latitude: 12.9254, longitude: 77.5931 }, 180, 300), accuracyMeters: 5 }));
    return utils;
  }

  it("starts the 'Cue is guiding' service with the directions", async () => {
    await startGuiding();
    expect(mockStart).toHaveBeenCalledWith(mainCopy.backgroundNotifyTitle, mainCopy.backgroundNotifyText("Home"));
  });

  it("in the background: keeps guiding, pauses the phone camera and says so; back on screen it resumes", async () => {
    const speak = jest.spyOn(SpeechController.prototype, "speak");
    const utils = await startGuiding();
    expect(cameraProps!.active).toBe(true);

    await act(async () => lifecycle?.("background"));
    expect(utils.getPathname()).toBe("/guiding");
    expect(speak).toHaveBeenCalledWith(mainCopy.backgroundNoCamera, expect.objectContaining({ priority: "danger" }));
    expect(cameraProps!.active).toBe(false);
    expect(mockStop).not.toHaveBeenCalled();

    await act(async () => lifecycle?.("active"));
    expect(speak).toHaveBeenCalledWith(mainCopy.backgroundCameraBack, expect.anything());
    expect(cameraProps!.active).toBe(true);
  });

  it("Stop ends the background service", async () => {
    const utils = await startGuiding();
    await fireEvent.press(screen.getByText("Stop"));
    await waitFor(() => expect(utils.getPathname()).toBe("/home"));
    expect(mockStop).toHaveBeenCalled();
  });

  it("says on screen whether guiding keeps going in the background", async () => {
    await startGuiding();
    expect(screen.getByTestId("guiding-background").props.children).toBe(mainCopy.backgroundOn);
  });

  it("if the service can't start, says why, and leaving Cue stops guiding as before", async () => {
    mockStart.mockImplementation(async () => {
      mockRunning = false;
      mockProblem = "this build of Cue doesn't include it";
      return false;
    });
    const utils = await startGuiding();
    expect(screen.getByTestId("guiding-background").props.children).toBe(mainCopy.backgroundOff("this build of Cue doesn't include it"));
    await act(async () => lifecycle?.("background"));
    await waitFor(() => expect(utils.getPathname()).toBe("/home"));
  });

  it("a permission question while guiding starts doesn't count as leaving Cue", async () => {
    let releaseStart: () => void = () => {};
    mockStart.mockImplementation(
      () =>
        new Promise<boolean>((resolve) => {
          releaseStart = () => resolve(true);
        }),
    );
    const utils = await renderRoute({ guiding: GuidingScreen, home: HomeScreen }, { initialUrl: "/guiding?placeId=home" });
    await waitFor(() => expect(mockStart).toHaveBeenCalled());
    // Android's "Allow Cue to send notifications?" window is open: Cue looks backgrounded.
    await act(async () => lifecycle?.("background"));
    await act(async () => releaseStart());
    expect(utils.getPathname()).toBe("/guiding");
  });
});
