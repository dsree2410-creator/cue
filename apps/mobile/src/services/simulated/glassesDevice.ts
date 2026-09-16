import type { GlassesConnectionState, GlassesDevice, GlassesSearchResult } from "@/services/contracts/simulated.ts";

const SEARCH_DURATION_MS = 1800; // prototype's searchAgain() timeout
const SIMULATED_BATTERY_PERCENT = 82; // "Cue Glasses · Battery 82 percent"

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** M1: simulated glasses connection, reproducing the prototype's exact
 * search timing and battery figure. Starts connected, matching the
 * prototype's initial state (`glassesOn: true`). */
export class SimulatedGlassesDevice implements GlassesDevice {
  private state: GlassesConnectionState = "connected";
  private listeners = new Set<(state: GlassesConnectionState) => void>();

  getState(): GlassesConnectionState {
    return this.state;
  }

  async search(): Promise<GlassesSearchResult> {
    await delay(SEARCH_DURATION_MS);
    return { found: true, batteryPercent: SIMULATED_BATTERY_PERCENT };
  }

  async connect(): Promise<void> {
    this.state = "connected";
    this.listeners.forEach((l) => l(this.state));
  }

  async disconnect(): Promise<void> {
    this.state = "disconnected";
    this.listeners.forEach((l) => l(this.state));
  }

  subscribe(callback: (state: GlassesConnectionState) => void): () => void {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }
}
