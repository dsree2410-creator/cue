import { useRef, useState } from "react";
import { Button, ScrollView, StyleSheet, Text, View } from "react-native";
import { CameraView } from "expo-camera";
import * as Device from "expo-device";
import { useObjectDetection, SSDLITE_320_MOBILENET_V3_LARGE } from "react-native-executorch";
import { useCaptureLoop } from "./useCaptureLoop.ts";
import { readBatteryPct, summarize, formatSummaryForReport, type CaptureSample } from "./metrics.ts";

/**
 * Primary detector per P2 (react-native-executorch's useObjectDetection,
 * SSDLite-MobileNetV3-Large, COCO-trained). forward(uri) is documented to
 * accept a local file:// URI directly — exactly what expo-camera's
 * takePictureAsync returns — so this is the simpler of the two
 * integrations (see FastTFLiteScreen.tsx for the harder one).
 *
 * NOT RUN. Written from the library's documented API, never executed
 * against a real device — docs/perception-research.md §3 records this
 * plainly. Whatever this screen actually measures once you run it is the
 * real finding; nothing here should be read as a result.
 */
export function ExecuTorchScreen() {
  const cameraRef = useRef<CameraView>(null);
  const model = useObjectDetection({ modelSource: SSDLITE_320_MOBILENET_V3_LARGE });
  const [log, setLog] = useState<string>("Not started.");
  const samplesRef = useRef<CaptureSample[]>([]);
  const startTimeRef = useRef<number>(0);
  const batteryStartRef = useRef<number | null>(null);
  const [shutterSilent, setShutterSilent] = useState<boolean | null>(null);

  const { running, start, stop } = useCaptureLoop(cameraRef, {
    intervalMs: 1000,
    onFrame: async (uri, captureMs) => {
      const inferenceStart = Date.now();
      const detections = await model.forward(uri);
      const inferenceMs = Date.now() - inferenceStart;
      const top = detections[0];
      samplesRef.current.push({
        captureMs,
        inferenceMs,
        detectionCount: detections.length,
        topLabel: top?.label,
        topScore: top?.score,
      });
      setLog(
        `samples: ${samplesRef.current.length}\n` +
          `last capture: ${captureMs}ms, inference: ${inferenceMs}ms\n` +
          `detections: ${detections.length}${top ? ` (top: ${top.label} @ ${(top.score * 100).toFixed(0)}%)` : ""}`,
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

  return (
    <View style={styles.container}>
      <CameraView ref={cameraRef} style={styles.camera} facing="back" />
      <ScrollView style={styles.panel}>
        <Text style={styles.heading}>ExecuTorch (SSDLite-MobileNetV3) — primary, per P2</Text>
        <Text style={styles.checklistItem}>
          Shutter silence — listen while running, then record what you heard. This is checked before
          anything else per P3: if it isn't silent, that alone overrides the still-capture route.
        </Text>
        <View style={styles.row}>
          <Button title="Heard a click" onPress={() => setShutterSilent(false)} />
          <Button title="Silent" onPress={() => setShutterSilent(true)} />
        </View>
        <Text>Shutter status recorded: {shutterSilent === null ? "not yet" : shutterSilent ? "SILENT" : "AUDIBLE CLICK"}</Text>
        <View style={styles.row}>
          <Button title={running ? "Running..." : "Start"} onPress={handleStart} disabled={running} />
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
  panel: { maxHeight: 260, backgroundColor: "#0F1F3D", padding: 12 },
  heading: { color: "#fff", fontWeight: "700", marginBottom: 8 },
  checklistItem: { color: "#d6e3e8", marginBottom: 8, fontSize: 13 },
  row: { flexDirection: "row", gap: 12, marginBottom: 8 },
  log: { color: "#fff", fontFamily: "monospace", marginTop: 8 },
});
