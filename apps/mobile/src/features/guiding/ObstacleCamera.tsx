import { useEffect, useRef, useState } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { CameraView } from "expo-camera";
import { File } from "expo-file-system";
import { models, useObjectDetector } from "react-native-executorch";
import type { DetectedAlert } from "@/speech/formatAlert.ts";
import { decodeJpegToRgba } from "@/services/perception/decodeImage.ts";
import {
  ObstacleAnnouncer,
  PERCEPTION_THRESHOLDS,
  pickObstacle,
  toObstacleAlert,
  toSeenObjects,
  type Box,
  type SeenObject,
} from "@/services/perception/obstacles.ts";

// Real on-device obstacle detection for the Guiding screen (Phase C).
//
// Model: RF-DETR Nano (Apache-2.0), chosen by the product owner after the
// spike (docs/perception-research.md §3.11). Runs entirely on the phone via
// react-native-executorch — no photo ever leaves the device. The model file
// downloads once on first use and is cached.
//
// Capture: silent still photos on a timer (P3 — shutterSound:false +
// skipProcessing:true, measured silent on the A35), not a frame processor.
// RF-DETR Nano measured ~1.1 s per capture, so this runs at about one frame
// a second; the busy guard means a slow frame is skipped, never queued.
//
// This file imports native modules that do not exist in Expo Go. Never
// import it directly — load it through ./loadObstacleCamera.ts.

export type ObstacleCameraStatus =
  | { kind: "loading"; progress: number }
  | { kind: "ready" }
  | { kind: "error"; message: string };

export interface ObstacleCameraProps {
  /** false pauses capture (the camera stays mounted). */
  active: boolean;
  onObstacle: (alert: DetectedAlert) => void;
  /** Every processed frame, for "what's in front of me?". */
  onFrame?: (seen: SeenObject[], at: number) => void;
  onStatus?: (status: ObstacleCameraStatus) => void;
  style?: StyleProp<ViewStyle>;
}

const CAPTURE_INTERVAL_MS = 1000;
const TARGET_SIZE = { w: 640, h: 480 }; // measured on the A35: ~25 ms decode, correct orientation
/** Consecutive failed frames before the screen is told the camera is broken. */
const MAX_CONSECUTIVE_ERRORS = 3;

type AnyBox =
  | { format: "xyxy"; xmin: number; ymin: number; xmax: number; ymax: number }
  | { format: "xywh"; xmin: number; ymin: number; w: number; h: number }
  | { format: "cxcywh"; cx: number; cy: number; w: number; h: number };

/** RF-DETR returns xyxy, but the library's type allows any format — convert rather than cast. */
function toXyxy(b: AnyBox): Box {
  switch (b.format) {
    case "xyxy":
      return { xmin: b.xmin, ymin: b.ymin, xmax: b.xmax, ymax: b.ymax };
    case "xywh":
      return { xmin: b.xmin, ymin: b.ymin, xmax: b.xmin + b.w, ymax: b.ymin + b.h };
    case "cxcywh":
      return { xmin: b.cx - b.w / 2, ymin: b.cy - b.h / 2, xmax: b.cx + b.w / 2, ymax: b.cy + b.h / 2 };
  }
}

/**
 * The camera's own 4:3 size nearest 640×480. Asking for a size the phone
 * doesn't list made CameraX round down to a tiny one in the spike (§3.7).
 */
function pickPictureSize(available: string[]): string | undefined {
  const parsed = available
    .map((s) => {
      const [w, h] = s.split("x").map(Number);
      return { s, w: w ?? 0, h: h ?? 0 };
    })
    .filter((x) => x.w > 0 && x.h > 0);
  const fourThree = parsed.filter((x) => Math.abs(x.w / x.h - 4 / 3) < 0.03);
  const pool = fourThree.length ? fourThree : parsed;
  if (!pool.length) return `${TARGET_SIZE.w}x${TARGET_SIZE.h}`;
  const cost = (x: { w: number; h: number }) => Math.abs(x.w - TARGET_SIZE.w) + Math.abs(x.h - TARGET_SIZE.h);
  return [...pool].sort((a, b) => cost(a) - cost(b))[0]!.s;
}

function deletePhoto(uri: string) {
  try {
    new File(uri).delete();
  } catch {
    // Cache files are cleared by Android eventually; never fail a frame over it.
  }
}

export function ObstacleCamera({ active, onObstacle, onFrame, onStatus, style }: ObstacleCameraProps) {
  const cameraRef = useRef<CameraView>(null);
  const detector = useObjectDetector(models.objectDetection.RFDETR_NANO.DEFAULT);
  const [cameraReady, setCameraReady] = useState(false);
  const [pictureSize, setPictureSize] = useState<string | undefined>(undefined);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [announcer] = useState(() => new ObstacleAnnouncer());

  // Latest callbacks without restarting the capture loop on every render.
  const callbacks = useRef({ onObstacle, onFrame, onStatus });
  useEffect(() => {
    callbacks.current = { onObstacle, onFrame, onStatus };
  });

  const progress = detector.downloadProgress ?? 0;
  const modelError = detector.error ? String(detector.error.message ?? detector.error) : null;
  useEffect(() => {
    const error = cameraError ?? modelError;
    if (error) callbacks.current.onStatus?.({ kind: "error", message: error });
    else if (detector.isReady && cameraReady) callbacks.current.onStatus?.({ kind: "ready" });
    else callbacks.current.onStatus?.({ kind: "loading", progress });
  }, [cameraError, modelError, detector.isReady, cameraReady, progress]);

  const detect = detector.detectObjects;
  useEffect(() => {
    if (!active || !cameraReady || !detect) return;
    let stopped = false;
    let busy = false;
    let consecutiveErrors = 0;
    announcer.reset();

    const tick = async () => {
      const camera = cameraRef.current;
      if (stopped || busy || !camera) return;
      busy = true;
      let uri: string | undefined;
      try {
        const photo = await camera.takePictureAsync({ shutterSound: false, skipProcessing: true, quality: 0.5 });
        uri = photo?.uri;
        if (stopped || !uri) return;
        const image = await decodeJpegToRgba(uri);
        const detections = await detect(image, { confidenceThreshold: PERCEPTION_THRESHOLDS.describe });
        if (stopped) return;
        const seen = toSeenObjects(
          detections.map((d) => ({ label: String(d.label), confidence: d.confidence, box: toXyxy(d.box as AnyBox) })),
          image.width,
          image.height,
        );
        const now = Date.now();
        consecutiveErrors = 0;
        callbacks.current.onFrame?.(seen, now);
        const announce = announcer.push(pickObstacle(seen), now);
        if (announce) callbacks.current.onObstacle(toObstacleAlert(announce));
      } catch (err) {
        consecutiveErrors += 1;
        if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS && !stopped) {
          setCameraError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (uri) deletePhoto(uri);
        busy = false;
      }
    };

    const timer = setInterval(tick, CAPTURE_INTERVAL_MS);
    void tick();
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [active, cameraReady, detect, announcer]);

  return (
    <View style={[styles.frame, style]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing="back"
        pictureSize={pictureSize}
        onCameraReady={async () => {
          if (!pictureSize) {
            try {
              setPictureSize(pickPictureSize((await cameraRef.current?.getAvailablePictureSizesAsync()) ?? []));
            } catch {
              setPictureSize(`${TARGET_SIZE.w}x${TARGET_SIZE.h}`);
            }
          }
          setCameraReady(true);
        }}
        onMountError={(e) => setCameraError(e.message)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: "hidden", borderRadius: 12, backgroundColor: "#000" },
});
