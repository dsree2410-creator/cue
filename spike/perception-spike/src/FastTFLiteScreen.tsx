import { useRef, useState } from "react";
import { Button, ScrollView, StyleSheet, Text, View } from "react-native";
import { CameraView } from "expo-camera";
import * as Device from "expo-device";
import { loadTensorflowModel, type TensorflowModel } from "react-native-fast-tflite";
import { Skia } from "@shopify/react-native-skia";
import { useCaptureLoop } from "./useCaptureLoop.ts";
import { readBatteryPct, summarize, formatSummaryForReport, type CaptureSample } from "./metrics.ts";

/**
 * Alternate detector per P2 (react-native-fast-tflite + a COCO SSD-MobileNet
 * .tflite). FLAGGED RISK, found during Stage R research and not resolved
 * here: fast-tflite's documented, maintained integration path is a Vision
 * Camera frame processor, which hands it a `Frame` already in the tensor
 * layout it wants. There is no documented, maintained path for feeding it
 * a still-capture JPEG URI (the still-capture route this spike is testing,
 * per P3) — nothing in the library's own README or examples covers it.
 *
 * The decode-to-tensor code below (JPEG -> Skia image -> raw RGBA pixels ->
 * resize -> drop alpha -> Float32) is my best-effort construction from
 * Skia's own documented API, NOT copied from a working fast-tflite example
 * — because none exists for this exact combination. Treat this file as the
 * single most likely thing to need real debugging on-device; if it doesn't
 * work, that is itself a valid, useful spike finding (see
 * docs/perception-research.md §2.1: it would mean this alternate really
 * only exists via Vision Camera, undermining the still-capture comparison
 * this screen is meant to provide).
 *
 * Model input size (300x300, standard for SSD-MobileNet-v2/v1 COCO
 * checkpoints from the TensorFlow model zoo) is assumed here — confirm
 * against whichever exact .tflite file gets bundled; a mismatched input
 * shape will throw at runSync, not silently misbehave.
 */
const MODEL_INPUT_SIZE = 300;
// Placeholder path — bundle an actual COCO SSD-MobileNet .tflite file
// (e.g. from the TensorFlow model zoo) into assets/ and point this at it
// before running; not included in this repo.
const MODEL_ASSET = require("../assets/ssd_mobilenet_v1.tflite");

async function decodeToInputTensor(uri: string): Promise<Float32Array> {
  const data = await Skia.Data.fromURI(uri);
  const image = Skia.Image.MakeImageFromEncoded(data);
  if (!image) throw new Error("Skia failed to decode capture — check the file URI and format");

  const surface = Skia.Surface.MakeOffscreen(MODEL_INPUT_SIZE, MODEL_INPUT_SIZE);
  if (!surface) throw new Error("Skia offscreen surface creation failed");
  const canvas = surface.getCanvas();
  canvas.drawImageRect(
    image,
    { x: 0, y: 0, width: image.width(), height: image.height() },
    { x: 0, y: 0, width: MODEL_INPUT_SIZE, height: MODEL_INPUT_SIZE },
    Skia.Paint(),
  );
  surface.flush();
  const resized = surface.makeImageSnapshot();
  const pixels = resized.readPixels(0, 0, {
    width: MODEL_INPUT_SIZE,
    height: MODEL_INPUT_SIZE,
    colorType: 4 /* RGBA_8888 */,
    alphaType: 1 /* Unpremul */,
  }) as Uint8Array | null;
  if (!pixels) throw new Error("Skia readPixels returned null");

  // Drop alpha, normalize 0-255 -> 0-1. Quantized models may instead want
  // raw uint8 0-255 — check the specific .tflite file's expected input dtype
  // before trusting this normalization.
  const rgbFloat = new Float32Array(MODEL_INPUT_SIZE * MODEL_INPUT_SIZE * 3);
  for (let i = 0, j = 0; i < pixels.length; i += 4, j += 3) {
    rgbFloat[j] = pixels[i]! / 255;
    rgbFloat[j + 1] = pixels[i + 1]! / 255;
    rgbFloat[j + 2] = pixels[i + 2]! / 255;
  }
  return rgbFloat;
}

export function FastTFLiteScreen() {
  const cameraRef = useRef<CameraView>(null);
  const modelRef = useRef<TensorflowModel | null>(null);
  const [modelReady, setModelReady] = useState(false);
  const [log, setLog] = useState<string>("Not started. Loading model...");
  const samplesRef = useRef<CaptureSample[]>([]);
  const startTimeRef = useRef<number>(0);
  const batteryStartRef = useRef<number | null>(null);
  const [shutterSilent, setShutterSilent] = useState<boolean | null>(null);

  if (!modelReady && modelRef.current === null) {
    loadTensorflowModel(MODEL_ASSET)
      .then((m) => {
        modelRef.current = m;
        setModelReady(true);
        setLog("Model loaded. Ready.");
      })
      .catch((err) => setLog(`Model load failed: ${String(err)}`));
  }

  const { running, start, stop } = useCaptureLoop(cameraRef, {
    intervalMs: 1000,
    onFrame: async (uri, captureMs) => {
      if (!modelRef.current) return;
      const inferenceStart = Date.now();
      const input = await decodeToInputTensor(uri);
      const outputs = modelRef.current.runSync([input]);
      const inferenceMs = Date.now() - inferenceStart;
      // Output tensor layout (boxes/classes/scores/count) is model-specific
      // — this assumes the standard SSD-MobileNet 4-output signature.
      // Verify against the actual bundled model's output shapes.
      const scores = outputs[2] as unknown as Float32Array | undefined;
      const topScore = scores ? Math.max(...Array.from(scores)) : undefined;
      samplesRef.current.push({ captureMs, inferenceMs, detectionCount: scores?.length ?? 0, topScore });
      setLog(`samples: ${samplesRef.current.length}\nlast capture: ${captureMs}ms, inference: ${inferenceMs}ms\ntop score: ${topScore?.toFixed(2) ?? "n/a"}`);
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
      "fast-tflite",
      Device.modelName ?? "unknown",
      Device.osVersion ?? "unknown",
      samplesRef.current,
      batteryStartRef.current,
      batteryEnd,
      durationSec,
    );
    setLog(formatSummaryForReport(summary, shutterSilent));
  };

  return (
    <View style={styles.container}>
      <CameraView ref={cameraRef} style={styles.camera} facing="back" />
      <ScrollView style={styles.panel}>
        <Text style={styles.heading}>fast-tflite + COCO SSD-MobileNet — alternate, per P2</Text>
        <Text style={styles.checklistItem}>
          This screen's JPEG-to-tensor decode is unverified glue code (see the file header comment)
          — if it crashes or throws, that is itself a real spike finding, not a bug to silently work
          around.
        </Text>
        <Text style={styles.checklistItem}>
          Shutter silence — same check as the other screen, recorded independently since it can vary
          by which native module is active.
        </Text>
        <View style={styles.row}>
          <Button title="Heard a click" onPress={() => setShutterSilent(false)} />
          <Button title="Silent" onPress={() => setShutterSilent(true)} />
        </View>
        <Text>Shutter status recorded: {shutterSilent === null ? "not yet" : shutterSilent ? "SILENT" : "AUDIBLE CLICK"}</Text>
        <View style={styles.row}>
          <Button title={running ? "Running..." : "Start"} onPress={handleStart} disabled={running || !modelReady} />
          <Button title="Stop & summarize" onPress={handleStop} disabled={!running} />
        </View>
        <Text style={styles.log}>{log}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  camera: { flex: 1 },
  panel: { maxHeight: 280, backgroundColor: "#0F1F3D", padding: 12 },
  heading: { color: "#fff", fontWeight: "700", marginBottom: 8 },
  checklistItem: { color: "#d6e3e8", marginBottom: 8, fontSize: 13 },
  row: { flexDirection: "row", gap: 12, marginBottom: 8 },
  log: { color: "#fff", fontFamily: "monospace", marginTop: 8 },
});
