import { useRef, useState } from "react";
import { Button, ScrollView, StyleSheet, Text, View } from "react-native";
import { CameraView } from "expo-camera";
import * as Device from "expo-device";
import { models, useObjectDetector } from "react-native-executorch";
import { useCaptureLoop } from "./useCaptureLoop";
import { decodeJpegToRgba } from "./decodeImage";
import { readBatteryPct, summarize, formatSummaryForReport, type CaptureSample } from "./metrics";

/**
 * Detector per P2: react-native-executorch, SSDLite-MobileNetV3-Large (COCO).
 * Written against 0.10.4's real types (useObjectDetector / detectObjects) —
 * the older useObjectDetection(...).forward(uri) form is deprecated and
 * removed from the main entrypoint. The model (~tens of MB) downloads from
 * Hugging Face on first launch, so the first run needs internet and a wait.
 *
 * NOT RUN on a device. Whatever this screen measures is the real finding.
 */
export function ExecuTorchScreen() {
  const cameraRef = useRef<CameraView>(null);
  const detector = useObjectDetector(models.objectDetection.SSDLITE320_MOBILENET_V3_LARGE.DEFAULT);
  const [log, setLog] = useState<string>("Not started.");
  const samplesRef = useRef<CaptureSample[]>([]);
  const startTimeRef = useRef<number>(0);
  const batteryStartRef = useRef<number | null>(null);
  const [shutterSilent, setShutterSilent] = useState<boolean | null>(null);
  const [sizeMode, setSizeMode] = useState<"small" | "full">("small");
  const [smallSize, setSmallSize] = useState<string | undefined>(undefined);

  // Round 1 captured the phone's full-resolution JPEG (decode ~440 ms). Ask the
  // camera for its smallest size that is still >= 480 px on the long side —
  // SSDLite resizes to 320 anyway, so extra pixels are pure cost.
  const pickSmallSize = async () => {
    try {
      const sizes = (await cameraRef.current?.getAvailablePictureSizesAsync()) ?? [];
      const parsed = sizes
        .map((s) => {
          const [w, h] = s.split("x").map(Number);
          return { s, w: w ?? 0, h: h ?? 0 };
        })
        .filter((x) => Math.max(x.w, x.h) >= 480)
        .sort((a, b) => a.w * a.h - b.w * b.h);
      setSmallSize(parsed[0]?.s);
    } catch {
      setSmallSize(undefined);
    }
  };
  const pictureSize = sizeMode === "small" ? smallSize : undefined;

  const { running, start, stop } = useCaptureLoop(cameraRef, {
    intervalMs: 1000,
    onFrame: async (uri, captureMs) => {
      if (!detector.detectObjects) return;
      const inferenceStart = Date.now();
      const image = await decodeJpegToRgba(uri);
      const decodeMs = Date.now() - inferenceStart;
      const detections = await detector.detectObjects(image);
      const inferenceMs = Date.now() - inferenceStart;
      const ranked = [...detections].sort((a, b) => b.confidence - a.confidence);
      const top = ranked[0];
      samplesRef.current.push({
        captureMs,
        inferenceMs,
        detectionCount: detections.length,
        topLabel: top ? String(top.label) : undefined,
        topScore: top?.confidence,
      });
      const topThree = ranked
        .slice(0, 3)
        .map((d) => `${String(d.label)} ${(d.confidence * 100).toFixed(0)}%`)
        .join("\n  ");
      setLog(
        `detections (${detections.length}), best 3:\n  ${topThree || "none"}\n` +
          `samples: ${samplesRef.current.length}\n` +
          `capture: ${captureMs}ms, decode: ${decodeMs}ms, decode+inference: ${inferenceMs}ms`,
      );
    },
  });

  const handleStart = async () => {
    samplesRef.current = [];
    startTimeRef.current = Date.now();
    batteryStartRef.current = await readBatteryPct();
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
      batteryStartRef.current,
      batteryEnd,
      durationSec,
    );
    setLog(formatSummaryForReport(summary, shutterSilent));
  };

  const status = detector.error
    ? `Model error: ${String(detector.error)}`
    : detector.isReady
      ? "Model ready."
      : `Downloading/loading model… ${Math.round((detector.downloadProgress ?? 0) * 100)}%`;

  return (
    <View style={styles.container}>
      <CameraView key={sizeMode} ref={cameraRef} style={styles.camera} facing="back" pictureSize={pictureSize} onCameraReady={pickSmallSize} />
      <ScrollView style={styles.panel}>
        <Text style={styles.heading}>ExecuTorch SSDLite-MobileNetV3 — {status}</Text>
        <Text style={styles.log}>{log}</Text>
        <Text style={styles.checklistItem}>
          1) Shutter silence first: tap Start, listen for any click on each capture, then record what you heard.
        </Text>
        <View style={styles.row}>
          <Button title="Heard a click" onPress={() => setShutterSilent(false)} />
          <Button title="Silent" onPress={() => setShutterSilent(true)} />
        </View>
        <Text style={styles.checklistItem}>
          Recorded: {shutterSilent === null ? "not yet" : shutterSilent ? "SILENT" : "AUDIBLE CLICK"}
        </Text>
        <View style={styles.row}>
          <Button
            title={`Photo size: ${sizeMode === "small" ? `small (${smallSize ?? "default"})` : "full"} — tap to switch`}
            onPress={() => setSizeMode((m) => (m === "small" ? "full" : "small"))}
            disabled={running}
          />
        </View>
        <View style={styles.row}>
          <Button title={running ? "Running..." : "Start"} onPress={handleStart} disabled={running || !detector.isReady} />
          <Button title="Stop & summarize" onPress={handleStop} disabled={!running} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  camera: { flex: 1 },
  panel: { maxHeight: 340, backgroundColor: "#0F1F3D", padding: 12 },
  heading: { color: "#fff", fontWeight: "700", marginBottom: 8 },
  checklistItem: { color: "#d6e3e8", marginBottom: 8, fontSize: 13 },
  row: { flexDirection: "row", gap: 12, marginBottom: 8 },
  log: { color: "#fff", fontFamily: "monospace", marginTop: 8 },
});
