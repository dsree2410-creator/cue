import type { UsbCamera, UsbCameraStatus } from "@/services/device/usbCamera.ts";
import { GlassesCameraController, type GlassesEvent, type GlassesState } from "./glassesCamera.ts";

const closed: UsbCameraStatus = { attached: false, open: false, name: null, width: 0, height: 0 };

class FakeUsbCamera implements UsbCamera {
  status: UsbCameraStatus = { ...closed };
  listeners: ((s: UsbCameraStatus) => void)[] = [];
  openResult: () => Promise<UsbCameraStatus> = async () => {
    this.status = { attached: true, open: true, name: "USB 2.0 Camera", width: 1280, height: 720 };
    return this.status;
  };
  opens = 0;
  closes = 0;
  getStatus = () => this.status;
  startWatching = jest.fn();
  open = () => {
    this.opens += 1;
    return this.openResult();
  };
  close = async () => {
    this.closes += 1;
    this.status = { ...this.status, open: false };
  };
  takePhoto = jest.fn();
  addListener(_event: "onChange", listener: (s: UsbCameraStatus) => void) {
    this.listeners.push(listener);
    return { remove: () => (this.listeners = this.listeners.filter((l) => l !== listener)) };
  }
  plugIn() {
    this.status = { attached: true, open: false, name: "USB 2.0 Camera", width: 0, height: 0 };
    this.listeners.forEach((l) => l({ ...this.status, reason: "attached" }));
  }
  unplug() {
    this.status = { ...closed };
    this.listeners.forEach((l) => l({ ...this.status, reason: "detached" }));
  }
}

function setup() {
  const camera = new FakeUsbCamera();
  const changes: { state: GlassesState; event: GlassesEvent | null }[] = [];
  const controller = new GlassesCameraController(camera, (state, event) => changes.push({ state, event }));
  const events = () => changes.map((c) => c.event).filter(Boolean);
  return { camera, controller, changes, events };
}

const flush = () => new Promise<void>((r) => setImmediate(r));

describe("GlassesCameraController", () => {
  it("uses the phone camera when no glasses camera is plugged in", () => {
    const { controller, camera, events } = setup();
    controller.start();
    expect(camera.startWatching).toHaveBeenCalled();
    expect(controller.current).toEqual({ kind: "absent" });
    expect(camera.opens).toBe(0);
    expect(events()).toEqual([]);
  });

  it("opens a glasses camera that is already plugged in, and says it's connected", async () => {
    const { controller, camera, events } = setup();
    camera.status = { attached: true, open: false, name: "USB 2.0 Camera", width: 0, height: 0 };
    controller.start();
    expect(controller.current).toEqual({ kind: "opening" });
    await flush();
    expect(controller.current).toEqual({ kind: "open", name: "USB 2.0 Camera" });
    expect(events()).toEqual(["connected"]);
  });

  it("switches to the glasses when plugged in mid-walk, and back to the phone when unplugged", async () => {
    const { controller, camera, events } = setup();
    controller.start();
    camera.plugIn();
    await flush();
    expect(controller.current.kind).toBe("open");
    camera.unplug();
    expect(controller.current).toEqual({ kind: "absent" });
    expect(events()).toEqual(["connected", "disconnected"]);
  });

  it("reports a camera that won't open (e.g. permission refused) and stays on the phone camera", async () => {
    const { controller, camera, events } = setup();
    camera.openResult = () => Promise.reject(Object.assign(new Error("Permission to use the glasses camera was not given."), { code: "PERMISSION_DENIED" }));
    controller.start();
    camera.plugIn();
    await flush();
    expect(controller.current).toEqual({ kind: "failed", message: "Permission to use the glasses camera was not given." });
    expect(events()).toEqual(["failed"]);
    // Unplugging a camera that never worked says nothing more.
    camera.unplug();
    expect(controller.current).toEqual({ kind: "absent" });
    expect(events()).toEqual(["failed"]);
  });

  it("tries again when the camera is plugged in again after failing", async () => {
    const { controller, camera, events } = setup();
    const works = camera.openResult;
    camera.openResult = () => Promise.reject(new Error("could not be started"));
    controller.start();
    camera.plugIn();
    await flush();
    camera.unplug();
    camera.openResult = works;
    camera.plugIn();
    await flush();
    expect(controller.current.kind).toBe("open");
    expect(events()).toEqual(["failed", "connected"]);
  });

  it("unplugged while Android is still asking permission: nothing to report", async () => {
    const { controller, camera, events } = setup();
    camera.openResult = () => Promise.reject(Object.assign(new Error("unplugged"), { code: "DISCONNECTED" }));
    controller.start();
    camera.plugIn();
    await flush();
    expect(controller.current).toEqual({ kind: "absent" });
    expect(events()).toEqual([]);
  });

  it("a glasses camera that stops sending pictures falls back to the phone", async () => {
    const { controller, camera, events } = setup();
    camera.status = { attached: true, open: false, name: "USB 2.0 Camera", width: 0, height: 0 };
    controller.start();
    await flush();
    controller.reportBroken("The glasses camera is not sending pictures.");
    expect(controller.current).toEqual({ kind: "failed", message: "The glasses camera is not sending pictures." });
    expect(camera.closes).toBe(1);
    expect(events()).toEqual(["connected", "failed"]);
  });

  it("releases the camera and stops listening when Guiding ends", async () => {
    const { controller, camera, events } = setup();
    camera.status = { attached: true, open: false, name: "USB 2.0 Camera", width: 0, height: 0 };
    controller.start();
    await flush();
    controller.stop();
    expect(camera.closes).toBe(1);
    expect(camera.listeners).toHaveLength(0);
    camera.unplug();
    expect(events()).toEqual(["connected"]);
  });

  it("closes a camera whose open finishes after Guiding ended", async () => {
    const { controller, camera } = setup();
    camera.status = { attached: true, open: false, name: "USB 2.0 Camera", width: 0, height: 0 };
    controller.start();
    controller.stop();
    await flush();
    expect(camera.closes).toBeGreaterThanOrEqual(1);
    expect(controller.current).toEqual({ kind: "absent" });
  });

  it("Read text and Guiding share the camera: leaving one doesn't close it for the other", async () => {
    const { controller: guiding, camera } = setup();
    camera.status = { attached: true, open: false, name: "USB 2.0 Camera", width: 0, height: 0 };
    guiding.start();
    await flush();
    const reading = new GlassesCameraController(camera, () => undefined);
    reading.start();
    expect(reading.current).toEqual({ kind: "open", name: "USB 2.0 Camera" });
    reading.stop();
    expect(camera.closes).toBe(0);
    guiding.stop();
    expect(camera.closes).toBe(1);
  });
});

describe("GlassesCameraController with the plug-in permission asker (2026-11-23)", () => {
  it("camera opened elsewhere ('opened' event): used, said once", async () => {
    const { controller, camera, events } = setup();
    controller.start();
    camera.status = { attached: true, open: true, name: "Webcam", width: 1280, height: 720 };
    camera.listeners.forEach((l) => l({ ...camera.status, reason: "opened" }));
    expect(controller.current).toEqual({ kind: "open", name: "Webcam" });
    expect(events()).toEqual(["connected"]);
  });

  it("busy (Android's question is open for the other opener): waits and retries, doesn't fail", async () => {
    jest.useFakeTimers();
    try {
      const { controller, camera, events } = setup();
      camera.status = { attached: true, open: false, name: "Webcam", width: 0, height: 0 };
      let first = true;
      camera.openResult = async () => {
        if (first) {
          first = false;
          throw Object.assign(new Error("busy"), { code: "BUSY" });
        }
        camera.status = { attached: true, open: true, name: "Webcam", width: 1280, height: 720 };
        return camera.status;
      };
      controller.start();
      await Promise.resolve();
      await Promise.resolve();
      expect(controller.current.kind).toBe("opening");
      jest.advanceTimersByTime(1500);
      await Promise.resolve();
      await Promise.resolve();
      expect(controller.current).toEqual({ kind: "open", name: "Webcam" });
      expect(events()).toEqual(["connected"]);
    } finally {
      jest.useRealTimers();
    }
  });
});
