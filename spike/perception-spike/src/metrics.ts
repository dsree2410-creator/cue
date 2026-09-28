import * as Battery from "expo-battery";

/**
 * Everything docs/perception-research.md §3 asks the spike to report. Kept
 * as one small module so both detector screens log identically and the
 * numbers are comparable to each other, not just internally consistent.
 */
export interface CaptureSample {
  captureMs: number;
  inferenceMs: number;
  detectionCount: number;
  topLabel?: string;
  topScore?: number;
}

export interface RunSummary {
  runner: "executorch" | "fast-tflite";
  device: string;
  osVersion: string;
  sampleCount: number;
  avgCaptureMs: number;
  avgInferenceMs: number;
  effectiveCapturesPerSecond: number;
  batteryStartPct: number | null;
  batteryEndPct: number | null;
  durationSec: number;
}

export function average(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

export async function readBatteryPct(): Promise<number | null> {
  try {
    const level = await Battery.getBatteryLevelAsync();
    // getBatteryLevelAsync returns -1 on devices/emulators that can't report it.
    return level >= 0 ? Math.round(level * 100) : null;
  } catch {
    return null;
  }
}

export function summarize(
  runner: RunSummary["runner"],
  device: string,
  osVersion: string,
  samples: CaptureSample[],
  batteryStartPct: number | null,
  batteryEndPct: number | null,
  durationSec: number,
): RunSummary {
  return {
    runner,
    device,
    osVersion,
    sampleCount: samples.length,
    avgCaptureMs: average(samples.map((s) => s.captureMs)),
    avgInferenceMs: average(samples.map((s) => s.inferenceMs)),
    effectiveCapturesPerSecond: samples.length > 0 ? samples.length / durationSec : 0,
    batteryStartPct,
    batteryEndPct,
    durationSec,
  };
}

/** Plain-text block matching the checklist in docs/perception-research.md §3 —
 * copy this straight into the doc/report once a run completes. */
export function formatSummaryForReport(s: RunSummary, shutterSilent: boolean | null): string {
  const lines = [
    `runner: ${s.runner}`,
    `device: ${s.device} (Android ${s.osVersion})`,
    `shutter silent (shutterSound:false + skipProcessing:true): ${
      shutterSilent === null ? "NOT YET CHECKED" : shutterSilent ? "YES" : "NO — forces the Vision Camera frame-processor route, see P3"
    }`,
    `samples: ${s.sampleCount} over ${s.durationSec.toFixed(1)}s`,
    `effective captures/sec: ${s.effectiveCapturesPerSecond.toFixed(2)}`,
    `avg capture time: ${s.avgCaptureMs.toFixed(0)}ms`,
    `avg inference time: ${s.avgInferenceMs.toFixed(0)}ms`,
    `battery: ${s.batteryStartPct ?? "?"}% -> ${s.batteryEndPct ?? "?"}% over ${(s.durationSec / 60).toFixed(1)} min`,
  ];
  return lines.join("\n");
}
