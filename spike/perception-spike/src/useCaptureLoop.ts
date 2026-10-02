import { useCallback, useRef, useState } from "react";
import type { CameraView } from "expo-camera";

/** What the camera says about the file it just wrote — used to check whether
 * photos arrive rotated (EXIF orientation 6/8 means "sensor is sideways"). */
export interface PhotoInfo {
  width: number;
  height: number;
  exifOrientation: number | undefined;
}

export interface CaptureLoopOptions {
  /** Poll interval — start conservative (P3/P9 both note the real ceiling
   * is unknown until measured); 1000ms is the starting point to measure
   * against, not a claim about what's achievable. */
  intervalMs?: number;
  onFrame: (uri: string, captureMs: number, info: PhotoInfo) => void | Promise<void>;
  /** Called when taking the photo or processing it throws — previously swallowed silently. */
  onError?: (err: unknown) => void;
}

/**
 * Still capture on a timer (P3, approved) — not a Vision Camera frame
 * processor. shutterSound:false + skipProcessing:true per the user's P3
 * addition; whether the device actually stays silent is a manual
 * pass/fail the person running this spike has to judge by ear and record
 * — there is no software signal for "did the speaker make a sound."
 */
export function useCaptureLoop(cameraRef: React.RefObject<CameraView | null>, opts: CaptureLoopOptions) {
  const [running, setRunning] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const busyRef = useRef(false);

  const tick = useCallback(async () => {
    if (busyRef.current || !cameraRef.current) return;
    busyRef.current = true;
    const start = Date.now();
    try {
      const photo = await cameraRef.current.takePictureAsync({
        shutterSound: false,
        skipProcessing: true,
        quality: 0.5,
        exif: true,
      });
      const captureMs = Date.now() - start;
      if (photo?.uri) {
        const exif = photo.exif as { Orientation?: number } | undefined;
        await opts.onFrame(photo.uri, captureMs, {
          width: photo.width,
          height: photo.height,
          exifOrientation: exif?.Orientation,
        });
      }
    } catch (err) {
      console.warn("[perception-spike] capture failed", err);
      opts.onError?.(err);
    } finally {
      busyRef.current = false;
    }
  }, [cameraRef, opts]);

  const start = useCallback(() => {
    if (timerRef.current) return;
    setRunning(true);
    timerRef.current = setInterval(tick, opts.intervalMs ?? 1000);
    void tick();
  }, [tick, opts.intervalMs]);

  const stop = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRunning(false);
  }, []);

  return { running, start, stop };
}
