import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { CameraView } from "expo-camera";
import { File } from "expo-file-system";
import { models, useImageEmbedder, useObjectDetector } from "react-native-executorch";
import type { DetectedAlert, Direction } from "@/speech/formatAlert.ts";
import { CLIP_NORMALIZE, DOOR_THRESHOLDS, DoorAnnouncer, findDoor, type DoorCheckResult, type RgbaImage } from "@/services/perception/doors.ts";
import { decodeJpegToRgba } from "@/services/perception/decodeImage.ts";
import { GEOMETRY } from "@/services/perception/geometry.ts";
import { assessVisibility, type VisibilityReading } from "@/services/perception/visibility.ts";
import { useOptionalTextReading } from "@/features/reading/TextReadingProvider.tsx";
import { UsbCameraPreview, usbCamera } from "@/services/device/usbCamera.ts";
import {
  ObstacleAnnouncer,
  PERCEPTION_THRESHOLDS,
  pickObstacles,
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
// Glasses: with a USB camera clipped to the user's glasses and plugged in,
// Guiding passes source="glasses" and the photos come from that camera
// instead (services/device/usbCamera.ts). Same one-a-second photos, same
// detection; the phone's camera is closed meanwhile.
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
  /** Which camera the photos come from. "glasses" only once Guiding has the USB camera open. */
  source?: "phone" | "glasses";
  onObstacle: (alert: DetectedAlert) => void;
  /** Every processed frame, for "what's in front of me?". */
  onFrame?: (seen: SeenObject[], at: number) => void;
  onStatus?: (status: ObstacleCameraStatus) => void;
  /** Every decoded frame: can the camera see well enough to trust detection? */
  onVisibility?: (reading: VisibilityReading, at: number) => void;
  /** Door check (Settings → Door detection): CLIP looks for a door every few frames (services/perception/doors.ts). */
  doors?: boolean;
  onDoor?: (direction: Direction) => void;
  /** How the door check is doing, for the screen (testing/diagnostics). */
  onDoorStatus?: (status: DoorStatus) => void;
  style?: StyleProp<ViewStyle>;
}

/** One photo about every second: the next starts this long after the last one started… */
const CAPTURE_INTERVAL_MS = 1000;
/** …but never sooner than this after it finished (time for speech and the screen). */
const MIN_GAP_MS = 150;
/** JPEG quality of glasses photos. 60 smeared small or distant objects; detection still downsizes. */
const GLASSES_DETECT_QUALITY = 85;
const GLASSES_READ_QUALITY = 95;
const TARGET_SIZE = { w: 640, h: 480 }; // measured on the A35: ~25 ms decode, correct orientation
const TARGET_PICTURE_SIZE = `${TARGET_SIZE.w}x${TARGET_SIZE.h}`;
/** Consecutive failed frames before the screen is told the camera is broken. */
const MAX_CONSECUTIVE_ERRORS = 3;
/** A capture that never settles (camera rebinding, released) must not stall the loop for good. */
const CAPTURE_TIMEOUT_MS = 5000;
/** PS14: time for the camera to switch to full resolution before a reading photo. */
const RESIZE_SETTLE_MS = 1200;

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
  if (!pool.length) return TARGET_PICTURE_SIZE;
  const cost = (x: { w: number; h: number }) => Math.abs(x.w - TARGET_SIZE.w) + Math.abs(x.h - TARGET_SIZE.h);
  return [...pool].sort((a, b) => cost(a) - cost(b))[0]!.s;
}

/** The camera's largest 4:3 size (or largest of any shape): distant signs need every pixel. */
function pickLargestSize(available: string[]): string | undefined {
  const parsed = available
    .map((s) => {
      const [w, h] = s.split("x").map(Number);
      return { s, w: w ?? 0, h: h ?? 0 };
    })
    .filter((x) => x.w > 0 && x.h > 0);
  const fourThree = parsed.filter((x) => Math.abs(x.w / x.h - 4 / 3) < 0.03);
  const pool = fourThree.length ? fourThree : parsed;
  return [...pool].sort((a, b) => b.w * b.h - a.w * a.h)[0]?.s;
}

function withTimeout<T>(promise: Promise<T>, ms: number, what: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${what} timed out after ${ms} ms`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err: unknown) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function deletePhoto(uri: string) {
  try {
    new File(uri).delete();
  } catch {
    // Cache files are cleared by Android eventually; never fail a frame over it.
  }
}

/** CLIP's image model, with CLIP's own colour normalisation (the library's default for it leaves that out). */
const baseClip = models.imageEmbeddings.CLIP_VIT_BASE_PATCH32.DEFAULT;
const DOOR_CLIP_MODEL = { ...baseClip, modelOpts: { ...baseClip.modelOpts, normalizeOpts: CLIP_NORMALIZE } };

type DoorCheck = (image: RgbaImage) => Promise<DoorCheckResult>;

export type DoorStatus =
  | { kind: "loading"; progress: number }
  | { kind: "ready"; lastScore: number | null }
  | { kind: "error"; message: string };

/** Loads CLIP (about 350 MB, downloaded once) only while mounted, i.e. while door detection is on. */
function DoorChecker({ onReady, onStatus }: { onReady: (check: DoorCheck | null) => void; onStatus?: (s: DoorStatus) => void }) {
  const embedder = useImageEmbedder(DOOR_CLIP_MODEL);
  const embed = embedder.embed;
  useEffect(() => {
    onReady(embedder.isReady && embed ? (image) => findDoor(image, (img) => embed(img)) : null);
    return () => onReady(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [embedder.isReady, embed]);
  const loadError = embedder.error ? String((embedder.error as { message?: string }).message ?? embedder.error) : null;
  const progress = Math.min(1, Math.max(0, (embedder.downloadProgress ?? 0) / 100));
  useEffect(() => {
    if (loadError) onStatus?.({ kind: "error", message: loadError });
    else if (!embedder.isReady) onStatus?.({ kind: "loading", progress });
    else onStatus?.({ kind: "ready", lastScore: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadError, embedder.isReady, progress]);
  return null;
}

export function ObstacleCamera({ active, source = "phone", onObstacle, onFrame, onStatus, onVisibility, doors = false, onDoor, onDoorStatus, style }: ObstacleCameraProps) {
  const cameraRef = useRef<CameraView>(null);
  const detector = useObjectDetector(models.objectDetection.RFDETR_NANO.DEFAULT);
  const [phoneReady, setPhoneReady] = useState(false);
  const glasses = source === "glasses" ? usbCamera : null;
  // Guiding only picks "glasses" once that camera is open and streaming.
  const cameraReady = glasses ? true : phoneReady;
  // Start at the target size, as the spike did. Starting with no size made
  // CameraX open at full resolution, then rebind to 640×480 just as the
  // capture loop began, so the first frames failed against a closing camera.
  const [pictureSize, setPictureSize] = useState(TARGET_PICTURE_SIZE);
  const sizeChecked = useRef(false);
  const sizes = useRef<{ detect: string; read?: string }>({ detect: TARGET_PICTURE_SIZE });
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [announcer] = useState(() => new ObstacleAnnouncer());
  const [doorAnnouncer] = useState(() => new DoorAnnouncer());
  const doorCheck = useRef<DoorCheck | null>(null);

  // A different camera starts with a clean slate. The phone camera's view
  // is unmounted while the glasses are used, so it must report ready again.
  // (Adjusted during render, React's pattern for state that follows a prop.)
  const [shownSource, setShownSource] = useState(source);
  if (shownSource !== source) {
    setShownSource(source);
    setCameraError(null);
    if (source === "glasses") setPhoneReady(false);
  }

  // Latest callbacks without restarting the capture loop on every render.
  // Shared with "Read text" (PS10), which borrows this camera during Guiding:
  // only one photo is taken at a time.
  const busy = useRef(false);
  const reader = useOptionalTextReading();
  const callbacks = useRef({ onObstacle, onFrame, onStatus, onVisibility, onDoor, onDoorStatus });
  useEffect(() => {
    callbacks.current = { onObstacle, onFrame, onStatus, onVisibility, onDoor, onDoorStatus };
  });

  // The library reports download progress as 0–100; the status is a 0–1 fraction.
  const progress = Math.min(1, Math.max(0, (detector.downloadProgress ?? 0) / 100));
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
    let consecutiveErrors = 0;
    // The camera's 35 mm-equivalent focal length, read once from a photo's
    // EXIF; distances use a typical phone value until then. A USB camera
    // writes no EXIF, so the glasses use their own typical value.
    let focal35mm: number | undefined = glasses ? GEOMETRY.glassesFocal35mm : undefined;
    announcer.reset();
    doorAnnouncer.reset();
    let frameIndex = 0;
    let doorBusy = false;

    const tick = async () => {
      const camera = cameraRef.current;
      if (stopped || busy.current || (!glasses && !camera)) return;
      busy.current = true;
      let uri: string | undefined;
      try {
        if (glasses) {
          const photo = await withTimeout(glasses.takePhoto(GLASSES_DETECT_QUALITY), CAPTURE_TIMEOUT_MS, "Taking a photo with the glasses camera");
          uri = photo.uri;
        } else {
          const photo = await withTimeout(
            camera!.takePictureAsync({ shutterSound: false, skipProcessing: true, quality: 0.5, exif: focal35mm === undefined }),
            CAPTURE_TIMEOUT_MS,
            "Taking a photo",
          );
          uri = photo?.uri;
          if (photo && focal35mm === undefined) {
            const reported = Number((photo.exif as Record<string, unknown> | undefined)?.FocalLengthIn35mmFilm);
            focal35mm = reported > 0 ? reported : GEOMETRY.defaultFocal35mm;
          }
        }
        if (stopped || !uri) return;
        // The glasses camera's frames are already upright (landscape);
        // only the phone's photos can arrive sideways.
        const image = await decodeJpegToRgba(uri, { fixSideways: !glasses });
        if (stopped) return;
        callbacks.current.onVisibility?.(assessVisibility(image.data, image.width, image.height), Date.now());
        const detections = await detect(image, { confidenceThreshold: PERCEPTION_THRESHOLDS.describe });
        if (stopped) return;
        const seen = toSeenObjects(
          detections.map((d) => ({ label: String(d.label), confidence: d.confidence, box: toXyxy(d.box as AnyBox) })),
          image.width,
          image.height,
          PERCEPTION_THRESHOLDS.describe,
          focal35mm,
        );
        const now = Date.now();
        setCameraError(null); // a good frame clears an earlier failure (no re-render if already null)
        consecutiveErrors = 0;
        callbacks.current.onFrame?.(seen, now);
        const announce = announcer.push(pickObstacles(seen), now);
        if (announce) callbacks.current.onObstacle(toObstacleAlert(announce));
        // Door check every few frames, on the same photo. It runs alongside
        // obstacle detection rather than holding up the next photo (2026-11-23:
        // waiting for it made obstacle alerts slower too).
        frameIndex += 1;
        const check = doorCheck.current;
        if (check && !doorBusy && frameIndex % DOOR_THRESHOLDS.everyFrames === 0) {
          doorBusy = true;
          void check(image)
            .then(
              (result) => {
                if (stopped) return;
                callbacks.current.onDoorStatus?.({ kind: "ready", lastScore: result.score });
                const say = doorAnnouncer.push(result.direction, Date.now(), result.score);
                if (say) callbacks.current.onDoor?.(say);
              },
              // A failed check is shown on screen, not swallowed (found on the phone: no doors, no clue why).
              (err: unknown) => {
                if (!stopped) callbacks.current.onDoorStatus?.({ kind: "error", message: err instanceof Error ? err.message : String(err) });
              },
            )
            .finally(() => {
              doorBusy = false;
            });
        }
      } catch (err) {
        if (stopped) return;
        consecutiveErrors += 1;
        const message = err instanceof Error ? err.message : String(err);
        // Every failed frame is logged: a silent failure here looks to the
        // tester exactly like "the camera runs but nothing is detected".
        // eslint-disable-next-line no-console
        console.warn(`[cue] Obstacle frame failed (${consecutiveErrors} in a row):`, message);
        if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) setCameraError(message);
      } finally {
        if (uri) deletePhoto(uri);
        busy.current = false;
      }
    };

    // Each photo starts once the previous one is done. A fixed timer skipped
    // every tick that fell while detection (~1.1 s) was still running, so
    // Cue looked only about once every two seconds and missed things.
    let timer: ReturnType<typeof setTimeout> | null = null;
    const loop = async () => {
      const started = Date.now();
      await tick();
      if (stopped) return;
      timer = setTimeout(loop, Math.max(MIN_GAP_MS, CAPTURE_INTERVAL_MS - (Date.now() - started)));
    };
    void loop();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [active, cameraReady, detect, announcer, doorAnnouncer, glasses]);

  // During Guiding this is the open camera, so "Read text" (voice or button)
  // uses it. Detection photos are 640×480, far too small for a distant sign
  // (PS14), so for a reading the camera switches to its full size, takes one
  // photo, and switches back. Detection pauses for those ~2 seconds.
  useEffect(() => {
    if (!cameraReady || !reader) return;
    if (glasses) {
      // The glasses stream at their full size all the time: no switching.
      return reader.lendCamera({
        takePhoto: async () => {
          const started = Date.now();
          while (busy.current && Date.now() - started < 4000) await new Promise((r) => setTimeout(r, 100));
          busy.current = true;
          try {
            const photo = await withTimeout(glasses.takePhoto(GLASSES_READ_QUALITY), CAPTURE_TIMEOUT_MS, "Taking a photo with the glasses camera");
            return { uri: photo.uri };
          } finally {
            busy.current = false;
          }
        },
      });
    }
    return reader.lendCamera({
      takePhoto: async () => {
        const started = Date.now();
        while (busy.current && Date.now() - started < 4000) await new Promise((r) => setTimeout(r, 100));
        busy.current = true;
        const { detect, read } = sizes.current;
        const resized = Boolean(read && read !== detect);
        try {
          if (resized) {
            setPictureSize(read!);
            await new Promise((r) => setTimeout(r, RESIZE_SETTLE_MS));
          }
          const take = () => withTimeout(cameraRef.current!.takePictureAsync({ shutterSound: false, quality: 0.95 }), CAPTURE_TIMEOUT_MS, "Taking a photo");
          // The first capture after a resize can land on the closing camera; one retry.
          const photo = await take().catch(() => (resized ? take() : null));
          return photo?.uri ? { uri: photo.uri } : null;
        } finally {
          if (resized) setPictureSize(detect);
          busy.current = false;
        }
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraReady, glasses]);

  const doorChecker = doors ? (
    <DoorChecker
      onReady={(check) => {
        doorCheck.current = check;
      }}
      onStatus={onDoorStatus}
    />
  ) : null;

  if (glasses) {
    // Live picture from the glasses (for testing what the camera sees), with
    // a label so a sighted helper knows which camera is in use. A build
    // without the preview view shows just the label.
    return (
      <View style={[styles.frame, styles.glasses, style]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {doorChecker}
        {UsbCameraPreview ? <UsbCameraPreview style={StyleSheet.absoluteFill} testID="glasses-preview" /> : null}
        <Text style={[styles.glassesText, UsbCameraPreview ? styles.glassesLabel : null]}>Glasses camera</Text>
      </View>
    );
  }

  return (
    <View style={[styles.frame, style]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {doorChecker}
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing="back"
        pictureSize={pictureSize}
        // Without this, expo-camera flashes the preview white on every
        // capture — once a second here, which reads as a stuttering camera.
        animateShutter={false}
        onCameraReady={async () => {
          if (!sizeChecked.current) {
            sizeChecked.current = true;
            try {
              // Only changes on a phone without 640×480. The rebind that
              // follows may fail a frame or two; the loop shrugs those off.
              const available = (await cameraRef.current?.getAvailablePictureSizesAsync()) ?? [];
              const best = pickPictureSize(available);
              sizes.current = { detect: best ?? TARGET_PICTURE_SIZE, read: pickLargestSize(available) };
              if (best) setPictureSize(best);
            } catch {
              // Keep the target size; CameraX picks the closest it has.
            }
          }
          setPhoneReady(true);
        }}
        onMountError={(e) => setCameraError(e.message)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: "hidden", borderRadius: 12, backgroundColor: "#000" },
  glasses: { alignItems: "center", justifyContent: "center" },
  glassesText: { color: "#fff", fontSize: 16 },
  // Over the live picture: small, in a corner, on a dark chip so it reads on any scene.
  glassesLabel: { position: "absolute", top: 8, left: 8, fontSize: 13, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: "rgba(0,0,0,0.6)", overflow: "hidden" },
});
