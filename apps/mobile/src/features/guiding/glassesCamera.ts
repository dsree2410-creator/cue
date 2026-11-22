import type { UsbCamera, UsbCameraStatus } from "@/services/device/usbCamera.ts";

// Which camera Guiding looks through. The glasses camera (USB) is used
// whenever it is plugged in and opens; otherwise, and the moment it is
// unplugged, the phone's own camera takes over. Each change is reported
// once, so Guiding can say it out loud.
//
// Pure (no React): the native camera is passed in, so this is unit-tested
// with a fake.

export type GlassesState =
  | { kind: "absent" }
  | { kind: "opening" }
  | { kind: "open"; name: string }
  | { kind: "failed"; message: string };

/** What the user should hear about. */
export type GlassesEvent = "connected" | "disconnected" | "failed";

// Guiding and Read text each watch the glasses camera with their own
// controller, and one can be open while the other's screen is still mounted
// underneath. Count users per camera, so leaving one screen doesn't close
// the camera the other is still reading from.
const users = new WeakMap<UsbCamera, number>();

export class GlassesCameraController {
  private state: GlassesState = { kind: "absent" };
  private subscription: { remove(): void } | null = null;
  private stopped = true; // until start()

  constructor(
    private readonly camera: UsbCamera,
    private readonly onChange: (state: GlassesState, event: GlassesEvent | null) => void,
  ) {}

  get current(): GlassesState {
    return this.state;
  }

  start(): void {
    this.stopped = false;
    users.set(this.camera, (users.get(this.camera) ?? 0) + 1);
    this.subscription = this.camera.addListener("onChange", (status) => this.onStatus(status));
    this.camera.startWatching();
    const status = this.camera.getStatus();
    if (status.open) this.set({ kind: "open", name: status.name ?? "USB camera" }, "connected");
    else if (status.attached) this.tryOpen();
  }

  /** Leaving Guiding: stop listening and release the camera (it streams, and drains the battery, while open). */
  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    const left = Math.max(0, (users.get(this.camera) ?? 1) - 1);
    users.set(this.camera, left);
    this.subscription?.remove();
    this.subscription = null;
    if (left === 0 && (this.state.kind === "open" || this.state.kind === "opening")) void this.camera.close().catch(() => undefined);
    this.state = { kind: "absent" };
  }

  /** The glasses camera stopped sending pictures: fall back to the phone, and try again on the next plug-in. */
  reportBroken(message: string): void {
    if (this.state.kind !== "open") return;
    void this.camera.close().catch(() => undefined);
    this.set({ kind: "failed", message }, "failed");
  }

  private onStatus(status: UsbCameraStatus): void {
    if (this.stopped) return;
    if (status.reason === "attached") {
      if (this.state.kind === "absent" || this.state.kind === "failed") this.tryOpen();
      return;
    }
    if (status.reason === "detached" || status.reason === "closed") {
      // An open camera that's now closed was unplugged (or dropped off the bus).
      if (this.state.kind === "open" && !status.open) this.set({ kind: "absent" }, "disconnected");
      else if (this.state.kind === "failed" && !status.attached) this.set({ kind: "absent" }, null);
      // While opening, open() itself rejects ("DISCONNECTED").
    }
  }

  private tryOpen(): void {
    if (this.state.kind === "opening" || this.state.kind === "open") return;
    this.set({ kind: "opening" }, null);
    this.camera.open().then(
      (status) => {
        if (this.stopped) {
          if (!users.get(this.camera)) void this.camera.close().catch(() => undefined);
          return;
        }
        this.set({ kind: "open", name: status.name ?? "USB camera" }, "connected");
      },
      (err: unknown) => {
        if (this.stopped) return;
        const message = err instanceof Error ? err.message : String(err);
        // Unplugged while asking: that's just "absent", nothing to report.
        if ((err as { code?: string } | null)?.code === "DISCONNECTED") this.set({ kind: "absent" }, null);
        else this.set({ kind: "failed", message }, "failed");
      },
    );
  }

  private set(state: GlassesState, event: GlassesEvent | null): void {
    this.state = state;
    this.onChange(state, event);
  }
}
