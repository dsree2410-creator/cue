import { useEffect, useRef, useState } from "react";
import {
  Button,
  Image,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { CameraView } from "expo-camera";
import * as Device from "expo-device";
import { useObjectDetector } from "react-native-executorch";
import { useCaptureLoop, type PhotoInfo } from "./useCaptureLoop";
import { annotate, decodeJpegToRgba, type RotationMode } from "./decodeImage";
import { readBatteryPct, summarize, formatSummaryForReport, type CaptureSample } from "./metrics";
import { buildReport, pickCenter, type DetectionItem, type FrameSample, type SessionInfo, type Trial } from "./report";

export type DetectorConfig = Parameters<typeof useObjectDetector>[0];

/** State that must survive switching models, so one report can cover all of them. */
export interface Session {
  trials: Trial[];
  shutter: SessionInfo["shutter"];
  batteryStartPct: number | null;
  onRecord: (t: Trial) => void;
  onClear: () => void;
  onShutter: (s: SessionInfo["shutter"]) => void;
  onBatteryStart: (pct: number | null) => void;
}

// Same threshold for every model so the comparison is fair (each model ships
// with a different default: 0.5 / 0.5 / 0.25). Low on purpose, so the top-3
// readout can show runner-up labels instead of hiding them.
const COMPARISON_THRESHOLD = 0.25;

// Photo sizes to compare. Round 3 accidentally ran at 320x240 (see docs §3.6),
// far below the ~640x480 COCO-style models are trained on.
// No "full": at 4080x3060 the A35 showed a black preview and full-res decode costs ~440 ms for no benefit.
const SIZE_OPTIONS = ["320x240", "640x480", "1280x960"] as const;
const DEFAULT_SIZE_INDEX = 1;
const QUICK_OBJECTS = ["person", "chair", "bottle", "laptop", "bed", "table", "cup", "phone", "bag", "sink", "door", "fan"];
const WINDOW = 5; // frames kept for each recorded trial
const ROTATION_MODES: RotationMode[] = ["auto", 0, 90, 180, 270];
const RANK_COLORS = ["#ff4d4d", "#ffd23f", "#3fd0ff"]; // 1st / 2nd / 3rd most confident
const RANK_NAMES = ["red", "yellow", "blue"];
const CENTER_COLOR = "#36e27a";

type AnyBox =
  | { format: "xyxy"; xmin: number; ymin: number; xmax: number; ymax: number }
  | { format: "xywh"; xmin: number; ymin: number; w: number; h: number }
  | { format: "cxcywh"; cx: number; cy: number; w: number; h: number };

/** All three models here return xyxy, but the type allows any format — convert rather than cast. */
function toXyxy(b: AnyBox): { xmin: number; ymin: number; xmax: number; ymax: number } {
  switch (b.format) {
    case "xyxy":
      return { xmin: b.xmin, ymin: b.ymin, xmax: b.xmax, ymax: b.ymax };
    case "xywh":
      return { xmin: b.xmin, ymin: b.ymin, xmax: b.xmin + b.w, ymax: b.ymin + b.h };
    case "cxcywh":
      return { xmin: b.cx - b.w / 2, ymin: b.cy - b.h / 2, xmax: b.cx + b.w / 2, ymax: b.cy + b.h / 2 };
  }
}

/** Pick the camera's own 4:3 size nearest the target, so Android doesn't round a 16:9 request down to something tiny. */
function resolveSize(target: string, available: string[]): string | undefined {
  if (target === "full") return undefined;
  const [tw, th] = target.split("x").map(Number) as [number, number];
  const parsed = available
    .map((s) => {
      const [w, h] = s.split("x").map(Number);
      return { s, w: w ?? 0, h: h ?? 0 };
    })
    .filter((x) => x.w > 0 && x.h > 0);
  const fourThree = parsed.filter((x) => Math.abs(x.w / x.h - 4 / 3) < 0.03);
  const pool = fourThree.length ? fourThree : parsed;
  if (!pool.length) return target; // list unavailable: let CameraX choose the closest itself
  return pool.sort((a, b) => Math.abs(a.w - tw) + Math.abs(a.h - th) - (Math.abs(b.w - tw) + Math.abs(b.h - th)))[0]!.s;
}

export function ExecuTorchScreen({
  config,
  modelKey,
  modelLabel,
  session,
}: {
  config: DetectorConfig;
  modelKey: string;
  modelLabel: string;
  session: Session;
}) {
  const cameraRef = useRef<CameraView>(null);
  const { height: windowHeight } = useWindowDimensions();
  const detector = useObjectDetector(config);
  const [previewUri, setPreviewUri] = useState<string | undefined>(undefined);
  const [log, setLog] = useState<string>("Not started.");
  const samplesRef = useRef<CaptureSample[]>([]);
  const recentRef = useRef<FrameSample[]>([]);
  const startTimeRef = useRef<number>(0);
  const [rotIdx, setRotIdx] = useState(0);
  const rotationMode = ROTATION_MODES[rotIdx]!;
  const [lastApplied, setLastApplied] = useState<number | undefined>(undefined);
  const [sizeIdx, setSizeIdx] = useState(DEFAULT_SIZE_INDEX);
  const [availableSizes, setAvailableSizes] = useState<string[]>([]);
  const [shown, setShown] = useState("");
  const [note, setNote] = useState("");
  const [reportText, setReportText] = useState("");
  // One camera for the whole session: remounting it on every model/size change
  // risked a black preview while Android released the previous instance.
  const [camKey, setCamKey] = useState(0);
  const [cameraStatus, setCameraStatus] = useState("starting…");
  const [frameErrors, setFrameErrors] = useState(0);
  const [lastError, setLastError] = useState("");

  const requestedSize = SIZE_OPTIONS[sizeIdx]!;
  const pictureSize = resolveSize(requestedSize, availableSizes);

  const onCameraReady = async () => {
    setCameraStatus("ready");
    try {
      setAvailableSizes((await cameraRef.current?.getAvailablePictureSizesAsync()) ?? []);
    } catch {
      setAvailableSizes([]);
    }
  };

  const { running, start, stop } = useCaptureLoop(cameraRef, {
    intervalMs: 1000,
    onError: (err) => {
      setFrameErrors((n) => n + 1);
      setLastError(err instanceof Error ? err.message : String(err));
    },
    onFrame: async (uri, captureMs, info: PhotoInfo) => {
      if (!detector.detectObjects) return;
      const t0 = Date.now();
      const image = await decodeJpegToRgba(uri, rotationMode);
      const decodeMs = Date.now() - t0;
      const t1 = Date.now();
      const detections = await detector.detectObjects(image, { confidenceThreshold: COMPARISON_THRESHOLD });
      const detectMs = Date.now() - t1;
      setLastApplied(image.rotation);
      const ranked = [...detections].sort((a, b) => b.confidence - a.confidence);
      const items: DetectionItem[] = ranked.map((d) => ({
        label: String(d.label),
        confidence: d.confidence,
        box: toXyxy(d.box),
      }));
      const center = pickCenter(items, image.width, image.height);
      setPreviewUri(
        annotate(image.skImage, [
          ...items.slice(0, 3).map((d, i) => ({ ...d.box!, color: RANK_COLORS[i]!, width: 2 })),
          ...(center ? [{ ...center.box!, color: CENTER_COLOR, width: 5 }] : []),
        ]) || image.previewUri,
      );
      const top = ranked[0];
      samplesRef.current.push({
        captureMs,
        inferenceMs: decodeMs + detectMs,
        detectionCount: detections.length,
        topLabel: top ? String(top.label) : undefined,
        topScore: top?.confidence,
      });
      recentRef.current = [
        ...recentRef.current,
        {
          top: items.slice(0, 3),
          center,
          captureMs,
          decodeMs,
          detectMs,
          photoW: info.width,
          photoH: info.height,
          modelW: image.width,
          modelH: image.height,
          exifOrientation: info.exifOrientation,
          decodedW: image.srcW,
          decodedH: image.srcH,
          rotation: image.rotation,
        },
      ].slice(-WINDOW);
      const topThree = items
        .slice(0, 3)
        .map((d, i) => `${RANK_NAMES[i]}: ${d.label} ${(d.confidence * 100).toFixed(0)}%`)
        .join("\n  ");
      setLog(
        `CENTRE (green): ${center ? `${center.label} ${(center.confidence * 100).toFixed(0)}% ${center.direction}` : "nothing"}\n` +
          `best 3 of ${detections.length}:\n  ${topThree || "none"}\n` +
          `frames: ${samplesRef.current.length}\n` +
          `shutter ${captureMs}ms | decode ${decodeMs}ms | detect ${detectMs}ms\n` +
          `camera said ${info.width}x${info.height} (EXIF ${info.exifOrientation ?? "?"}), decoded ${image.srcW}x${image.srcH}\n` +
          `rotated ${image.rotation}°, model saw ${image.width}x${image.height}`,
      );
    },
  });

  // Switching model keeps the same camera; stop any running loop so it never mixes models.
  useEffect(() => {
    stop();
    recentRef.current = [];
    setPreviewUri(undefined);
    setLog("Not started.");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelKey]);

  const handleStart = async () => {
    setFrameErrors(0);
    setLastError("");
    samplesRef.current = [];
    recentRef.current = [];
    startTimeRef.current = Date.now();
    if (session.batteryStartPct === null) session.onBatteryStart(await readBatteryPct());
    start();
  };

  const handleStop = async () => {
    stop();
    const durationSec = (Date.now() - startTimeRef.current) / 1000;
    const batteryEnd = await readBatteryPct();
    const summary = summarize(
      "executorch",
      Device.modelName ?? "unknown",
      Device.osVersion ?? "unknown",
      samplesRef.current,
      session.batteryStartPct,
      batteryEnd,
      durationSec,
    );
    setLog(formatSummaryForReport(summary, session.shutter === "silent" ? true : session.shutter === "audible click" ? false : null));
  };

  const record = () => {
    const what = shown.trim();
    if (!what) {
      setNote("Type (or tap) what you are pointing at first.");
      return;
    }
    if (recentRef.current.length === 0) {
      setNote("Tap Start and wait for a reading first.");
      return;
    }
    session.onRecord({
      at: new Date().toISOString(),
      shown: what,
      modelKey,
      modelLabel,
      rotateFix: rotationMode !== 0,
      rotationMode: String(rotationMode),
      requestedSize,
      frames: [...recentRef.current],
    });
    setNote(`Recorded #${session.trials.length + 1}: "${what}" (${recentRef.current.length} frames).`);
  };

  const shareReport = async () => {
    if (session.trials.length === 0) {
      setNote("Nothing recorded yet — point at an object, then tap Record.");
      return;
    }
    const text = buildReport(session.trials, {
      device: Device.modelName ?? "unknown",
      android: Device.osVersion ?? "unknown",
      shutter: session.shutter,
      batteryStartPct: session.batteryStartPct,
      batteryNowPct: await readBatteryPct(),
      threshold: COMPARISON_THRESHOLD,
      availableSizes,
    });
    setReportText(text);
    try {
      await Share.share({ message: text });
    } catch {
      setNote("Share sheet failed — long-press the report text below to copy it.");
    }
  };

  const status = detector.error
    ? `Model error: ${String(detector.error)}`
    : detector.isReady
      ? "Model ready."
      : `Downloading/loading model… ${Math.round((detector.downloadProgress ?? 0) * 100)}%`;

  return (
    <View style={styles.container}>
      <CameraView
        key={camKey}
        ref={cameraRef}
        style={styles.camera}
        facing="back"
        pictureSize={pictureSize}
        onCameraReady={onCameraReady}
        onMountError={(e) => {
          setCameraStatus(`ERROR: ${e.message}`);
          setNote(`Camera failed to start: ${e.message}. Tap "Restart camera", or close the app fully and reopen it.`);
        }}
      />
      <View style={[styles.panel, { height: Math.round(windowHeight * 0.55) }]}>
        <Text style={styles.heading} numberOfLines={2}>
          {modelLabel} — {status} | camera: {cameraStatus}
        </Text>
        <View style={styles.row}>
          <View style={styles.flex1}>
            <Button title={running ? "Running..." : "Start"} onPress={handleStart} disabled={running || !detector.isReady} />
          </View>
          <View style={styles.flex1}>
            <Button title="Stop & summarize" onPress={handleStop} disabled={!running} />
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips} keyboardShouldPersistTaps="handled">
          {QUICK_OBJECTS.map((o) => (
            <Pressable key={o} onPress={() => setShown(o)} style={[styles.chip, shown === o && styles.chipOn]}>
              <Text style={styles.chipText}>{o}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <View style={styles.row}>
          <TextInput
            style={[styles.input, styles.flex1]}
            value={shown}
            onChangeText={setShown}
            placeholder="What are you pointing at?"
            placeholderTextColor="#8aa0b8"
            autoCapitalize="none"
          />
          <Button title="Record" onPress={record} />
        </View>

        <ScrollView keyboardShouldPersistTaps="handled">
          {note ? <Text style={styles.note}>{note}</Text> : null}
          {frameErrors > 0 ? (
            <Text style={styles.error}>
              {frameErrors} frame(s) failed — last error: {lastError}
            </Text>
          ) : null}
          <View style={styles.readoutRow}>
            {previewUri ? <Image source={{ uri: previewUri }} style={styles.preview} resizeMode="contain" /> : null}
            <Text style={[styles.log, styles.flex1]}>{log}</Text>
          </View>

          <Button
            title="Restart camera"
            onPress={() => {
              stop();
              setCameraStatus("starting…");
              setCamKey((k) => k + 1);
            }}
          />
          <View style={styles.gap} />
          <Button title={`Share report (${session.trials.length} recorded)`} onPress={shareReport} />
          <View style={styles.gap} />
          <Button title="Clear all recorded trials" onPress={session.onClear} color="#a33" disabled={session.trials.length === 0} />

          <Text style={styles.checklistItem}>Shutter sound — listen while it runs, then tap what you heard:</Text>
          <View style={styles.row}>
            <View style={styles.flex1}>
              <Button title="Heard a click" onPress={() => session.onShutter("audible click")} />
            </View>
            <View style={styles.flex1}>
              <Button title="Silent" onPress={() => session.onShutter("silent")} />
            </View>
          </View>
          <Text style={styles.checklistItem}>Recorded: {session.shutter}</Text>

          <Button
            title={`Rotation: ${rotationMode === "auto" ? `auto${lastApplied !== undefined ? ` (applied ${lastApplied}°)` : ""}` : `${rotationMode}°`} — tap for next`}
            onPress={() => setRotIdx((i) => (i + 1) % ROTATION_MODES.length)}
            disabled={running}
          />
          <Text style={styles.checklistItem}>Make the thumbnail upright: if it is sideways or upside-down, Stop, tap Rotation until it is, then Start.</Text>
          <View style={styles.gap} />
          <Button
            title={`Photo size: ${requestedSize} → camera gives ${pictureSize ?? "full"} — tap for next`}
            onPress={() => setSizeIdx((i) => (i + 1) % SIZE_OPTIONS.length)}
            disabled={running}
          />
          {reportText ? (
            <>
              <Text style={styles.checklistItem}>Report (long-press to copy if the share sheet fails):</Text>
              <Text style={styles.reportText} selectable>
                {reportText}
              </Text>
            </>
          ) : null}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  camera: { flex: 1, minHeight: 90 },
  panel: { backgroundColor: "#0F1F3D", padding: 12 },
  flex1: { flex: 1 },
  gap: { height: 8 },
  readoutRow: { flexDirection: "row", gap: 10, marginBottom: 8 },
  heading: { color: "#fff", fontWeight: "700", marginBottom: 6 },
  checklistItem: { color: "#d6e3e8", marginVertical: 8, fontSize: 13 },
  note: { color: "#ffd479", marginBottom: 6, fontSize: 13 },
  error: { color: "#ff8080", marginBottom: 6, fontSize: 13, fontWeight: "700" },
  row: { flexDirection: "row", gap: 12, marginBottom: 8, alignItems: "center" },
  log: { color: "#fff", fontFamily: "monospace", marginTop: 4, fontSize: 12 },
  preview: { width: 130, height: 130, backgroundColor: "#000" },
  chips: { flexGrow: 0, marginBottom: 8 },
  chip: { backgroundColor: "#1d3560", borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6, marginRight: 6 },
  chipOn: { backgroundColor: "#2f6fd6" },
  chipText: { color: "#fff", fontSize: 13 },
  input: { backgroundColor: "#16294d", color: "#fff", borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6 },
  reportText: { color: "#cfe0f3", fontFamily: "monospace", fontSize: 11 },
});
