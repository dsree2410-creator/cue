import { act, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import GuidingScreen from "./guiding.tsx";
import HomeScreen from "./home.tsx";
import { activityLog } from "@/state/activityLog.ts";
import { services } from "@/services/container.ts";
import { mainCopy } from "@/copy/index.ts";
import { SpeechController } from "@/speech/SpeechController.ts";
import type { ObstacleCameraProps } from "@/features/guiding/ObstacleCamera.tsx";
import type { UsbCameraStatus } from "@/services/device/usbCamera.ts";

// The glasses camera (USB) on the Guiding screen: used when plugged in,
// the phone camera otherwise, and every switch is said out loud.

let cameraProps: ObstacleCameraProps | null = null;
jest.mock("@/features/guiding/loadObstacleCamera.ts", () => ({
  loadObstacleCamera: () =>
    function FakeObstacleCamera(props: ObstacleCameraProps) {
      cameraProps = props;
      return null;
    },
}));

const mockUsb = {
  status: { attached: false, open: false, name: null, width: 0, height: 0 } as UsbCameraStatus,
  listeners: [] as ((s: UsbCameraStatus) => void)[],
  closes: 0,
  getStatus: () => mockUsb.status,
  startWatching: () => undefined,
  open: async () => {
    mockUsb.status = { attached: true, open: true, name: "USB 2.0 Camera", width: 1280, height: 720 };
    return mockUsb.status;
  },
  close: async () => {
    mockUsb.closes += 1;
  },
  takePhoto: async () => ({ uri: "file:///cache/x.jpg", width: 1280, height: 720 }),
  addListener: (_e: "onChange", l: (s: UsbCameraStatus) => void) => {
    mockUsb.listeners.push(l);
    return { remove: () => (mockUsb.listeners = mockUsb.listeners.filter((x) => x !== l)) };
  },
  send(status: UsbCameraStatus) {
    mockUsb.status = status;
    mockUsb.listeners.forEach((l) => l(status));
  },
};
// A getter: the factory runs before mockUsb is initialised (imports are hoisted).
jest.mock("@/services/device/usbCamera.ts", () => ({
  get usbCamera() {
    return mockUsb;
  },
}));

function renderGuiding() {
  return renderRoute({ guiding: GuidingScreen, home: HomeScreen }, { initialUrl: "/guiding?placeId=home" });
}

describe("GuidingScreen with the glasses camera", () => {
  beforeEach(() => {
    cameraProps = null;
    mockUsb.status = { attached: false, open: false, name: null, width: 0, height: 0 };
    mockUsb.listeners = [];
    mockUsb.closes = 0;
    jest.spyOn(services.permissions, "getCameraStatus").mockResolvedValue("granted");
  });
  afterEach(() => {
    activityLog.__reset();
    jest.restoreAllMocks();
  });

  it("uses the phone camera when no glasses camera is plugged in", async () => {
    await renderGuiding();
    await waitFor(() => expect(cameraProps).not.toBeNull());
    expect(cameraProps!.source).toBe("phone");
  });

  it("uses a glasses camera that is already plugged in, and says so", async () => {
    mockUsb.status = { attached: true, open: false, name: "USB 2.0 Camera", width: 0, height: 0 };
    const speakSpy = jest.spyOn(SpeechController.prototype, "speak");
    await renderGuiding();
    await waitFor(() => expect(cameraProps?.source).toBe("glasses"));
    expect(speakSpy).toHaveBeenCalledWith(mainCopy.glassesConnected, expect.anything());
    await act(async () => cameraProps!.onStatus?.({ kind: "ready" }));
    expect(screen.getByText(mainCopy.glassesOn("USB 2.0 Camera"))).toBeTruthy();
  });

  it("Android's 'Allow Cue to access Webcam?' while the camera opens doesn't stop Guiding (2026-11-23)", async () => {
    mockUsb.status = { attached: true, open: false, name: "Webcam", width: 0, height: 0 };
    let answer: () => void = () => {};
    const realOpen = mockUsb.open;
    mockUsb.open = () =>
      new Promise((resolve) => {
        answer = () => {
          mockUsb.status = { attached: true, open: true, name: "Webcam", width: 1280, height: 720 };
          resolve(mockUsb.status);
        };
      });
    let lifecycle: ((s: "active" | "background" | "inactive") => void) | undefined;
    jest.spyOn(services.appLifecycle, "addStateListener").mockImplementation((cb) => {
      lifecycle = cb;
      return () => {};
    });
    try {
      const utils = await renderGuiding();
      await waitFor(() => expect(cameraProps).not.toBeNull());
      // The question is on screen: Cue looks backgrounded.
      await act(async () => lifecycle?.("background"));
      expect(utils.getPathname()).toBe("/guiding");
      await act(async () => answer());
      await waitFor(() => expect(cameraProps?.source).toBe("glasses"));
    } finally {
      mockUsb.open = realOpen;
    }
  });

  it("switches back to the phone camera, out loud, when the glasses camera is unplugged", async () => {
    mockUsb.status = { attached: true, open: false, name: "USB 2.0 Camera", width: 0, height: 0 };
    const speakSpy = jest.spyOn(SpeechController.prototype, "speak");
    await renderGuiding();
    await waitFor(() => expect(cameraProps?.source).toBe("glasses"));
    await act(async () => mockUsb.send({ attached: false, open: false, name: null, width: 0, height: 0, reason: "detached" }));
    expect(cameraProps!.source).toBe("phone");
    expect(speakSpy).toHaveBeenCalledWith(mainCopy.glassesDisconnected, expect.objectContaining({ priority: "danger" }));
  });

  it("a glasses camera that stops sending pictures hands over to the phone camera instead of failing", async () => {
    mockUsb.status = { attached: true, open: false, name: "USB 2.0 Camera", width: 0, height: 0 };
    const speakSpy = jest.spyOn(SpeechController.prototype, "speak");
    await renderGuiding();
    await waitFor(() => expect(cameraProps?.source).toBe("glasses"));
    await act(async () => cameraProps!.onStatus?.({ kind: "error", message: "The glasses camera is not sending pictures." }));
    expect(cameraProps!.source).toBe("phone");
    expect(speakSpy).toHaveBeenCalledWith(mainCopy.glassesFailed, expect.anything());
    expect(speakSpy).not.toHaveBeenCalledWith(mainCopy.cameraFailed, expect.anything());
    expect(mockUsb.closes).toBe(1);
  });

  it("releases the glasses camera when Guiding ends", async () => {
    mockUsb.status = { attached: true, open: false, name: "USB 2.0 Camera", width: 0, height: 0 };
    const utils = await renderGuiding();
    await waitFor(() => expect(cameraProps?.source).toBe("glasses"));
    await act(async () => utils.unmount());
    expect(mockUsb.closes).toBe(1);
    expect(mockUsb.listeners).toHaveLength(0);
  });
});
