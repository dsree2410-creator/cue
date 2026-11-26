import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import type { KeepAwake } from "@/services/contracts/device.ts";

/**
 * M2: guiding mode keeps the screen awake only in the foreground; the
 * contract's synchronous signature matches the design's fire-and-forget
 * usage (a screen calls `activate`/`deactivate` on focus change and doesn't
 * await it), so the underlying async calls are intentionally not awaited.
 */
export class DeviceKeepAwake implements KeepAwake {
  activate(tag: string): void {
    void activateKeepAwakeAsync(tag);
  }

  deactivate(tag: string): void {
    void deactivateKeepAwake(tag);
  }
}
