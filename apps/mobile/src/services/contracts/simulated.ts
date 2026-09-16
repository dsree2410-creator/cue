// Cue hardware and AI (Section 1 table) — simulated, reproducing the
// prototype's exact behavior and timings behind interfaces a real
// implementation can replace once a hardware/model spec exists (M1).
import type { DetectedAlert } from "@/speech/formatAlert.ts";
import type { SavedPlaceRecord } from "./backend.ts";

export type GlassesConnectionState = "connected" | "disconnected";

export interface GlassesSearchResult {
  found: boolean;
  batteryPercent?: number;
}

export interface GlassesDevice {
  getState(): GlassesConnectionState;
  /** Prototype's searchAgain(): 1.8s simulated search. */
  search(): Promise<GlassesSearchResult>;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  subscribe(callback: (state: GlassesConnectionState) => void): () => void;
}

export interface DetectionEngine {
  /** Emits DEMO_ALERTS in order on a 2600ms interval (prototype's
   * startGuiding), stops after the 6th. */
  startGuiding(onAlert: (alert: DetectedAlert) => void, onArrived: () => void): void;
  stopGuiding(): void;
  isGuiding(): boolean;
  /** One-shot "what's ahead" query for the Guiding screen's swipe gesture
   * (M3) — independent of the running alert interval/index. */
  describeAhead(): DetectedAlert;
}

export interface CurrencyReadResult {
  amount: string;
  lowConfidence: boolean;
}

export interface CurrencyRecognizer {
  /** Picks a random note as the prototype's readNote() does
   * (₹500/₹200/₹100 low-confidence/₹50). */
  readNote(): Promise<CurrencyReadResult>;
}

export interface TextReader {
  /** Prototype's aimNext(): "Platform 3 — Trains to Central". */
  readAimedText(): Promise<string>;
}

export interface VoiceInput {
  /** Simulated: always resolves "Office" (prototype's voiceSearch/M5). */
  listenOnce(): Promise<string>;
}

export interface RouteSummary {
  /** e.g. "MG Road" (the place's own address text). */
  addressLabel: string;
  /** e.g. "8 min walk" — computed fresh each call, never stored (D10/M12:
   * walk time is derived, not persisted). */
  etaLabel: string;
}

export interface RouteGuide {
  getRouteSummary(place: SavedPlaceRecord): RouteSummary;
}
