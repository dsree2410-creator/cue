import { act, render } from "@testing-library/react-native";
import type { UsbCameraStatus } from "@/services/device/usbCamera.ts";

// A stand-in for the glasses camera (the real one is native).
const mockListeners: ((s: UsbCameraStatus) => void)[] = [];
const mockCamera: {
  status: UsbCameraStatus;
  getStatus: () => UsbCameraStatus;
  startWatching: jest.Mock;
  open: jest.Mock<Promise<UsbCameraStatus>, []>;
  close: jest.Mock<Promise<void>, []>;
  takePhoto: jest.Mock;
  addListener: (e: "onChange", l: (s: UsbCameraStatus) => void) => { remove(): void };
} = {
  status: { attached: false, open: false, name: null, width: 0, height: 0 },
  getStatus: () => mockCamera.status,
  startWatching: jest.fn(),
  open: jest.fn(async (): Promise<UsbCameraStatus> => {
    mockCamera.status = { ...mockCamera.status, open: true };
    return mockCamera.status;
  }),
  close: jest.fn(async (): Promise<void> => {
    mockCamera.status = { ...mockCamera.status, open: false };
  }),
  takePhoto: jest.fn(),
  addListener: (_e: "onChange", l: (s: UsbCameraStatus) => void) => {
    mockListeners.push(l);
    return { remove: () => mockListeners.splice(mockListeners.indexOf(l), 1) };
  },
};
jest.mock("@/services/device/usbCamera.ts", () => ({
  get usbCamera() {
    return mockCamera;
  },
  UsbCameraPreview: null,
}));

// eslint-disable-next-line import/first
import { GlassesPermissionAsker } from "./GlassesPermissionAsker.tsx";
// eslint-disable-next-line import/first
import { services } from "@/services/container.ts";

const flush = () => act(async () => {});

beforeEach(() => {
  mockListeners.length = 0;
  mockCamera.status = { attached: false, open: false, name: null, width: 0, height: 0 };
  mockCamera.open.mockClear();
  mockCamera.close.mockClear();
  jest.spyOn(services.appLifecycle, "getCurrentState").mockReturnValue("active");
});
afterEach(() => jest.restoreAllMocks());

describe("GlassesPermissionAsker (2026-11-23)", () => {
  it("asks as soon as the webcam is plugged in (opens it), then releases it", async () => {
    await render(<GlassesPermissionAsker />);
    expect(mockCamera.open).not.toHaveBeenCalled();
    mockCamera.status = { attached: true, open: false, name: "Webcam", width: 0, height: 0 };
    await act(async () => mockListeners.forEach((l) => l({ ...mockCamera.status, reason: "attached" })));
    await flush();
    expect(mockCamera.open).toHaveBeenCalledTimes(1);
    expect(mockCamera.close).toHaveBeenCalledTimes(1);
  });

  it("asks at start when the webcam is already plugged in", async () => {
    mockCamera.status = { attached: true, open: false, name: "Webcam", width: 0, height: 0 };
    await render(<GlassesPermissionAsker />);
    await flush();
    expect(mockCamera.open).toHaveBeenCalledTimes(1);
  });

  it("does nothing when the camera is already open (a screen is using it)", async () => {
    mockCamera.status = { attached: true, open: true, name: "Webcam", width: 1280, height: 720 };
    await render(<GlassesPermissionAsker />);
    await flush();
    expect(mockCamera.open).not.toHaveBeenCalled();
  });
});
