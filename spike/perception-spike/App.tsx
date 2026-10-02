import { useState } from "react";
import { Button, Platform, SafeAreaView, ScrollView, StatusBar as RNStatusBar, StyleSheet, Text, View } from "react-native";
import { useCameraPermissions } from "expo-camera";
import { StatusBar } from "expo-status-bar";
import { models } from "react-native-executorch";
import { ExecuTorchScreen, type DetectorConfig, type Session } from "./src/ExecuTorchScreen";
import type { Trial } from "./src/report";

// Each model downloads on first use (RF-DETR / YOLO are much larger than SSDLite),
// so the first tap on a new model needs internet and a wait.
const MODELS: { key: string; label: string; note: string; config: DetectorConfig }[] = [
  {
    key: "ssdlite",
    label: "SSDLite (ruled out)",
    note: "COCO mAP 21.3 — measured on your phone: ~23% top-1, ruled out",
    config: models.objectDetection.SSDLITE320_MOBILENET_V3_LARGE.DEFAULT,
  },
  {
    key: "rfdetr-nano",
    label: "RF-DETR Nano",
    note: "COCO mAP 48.4 — Apache-2.0 (shippable)",
    config: models.objectDetection.RFDETR_NANO.DEFAULT,
  },
  {
    key: "yolo26n-384",
    label: "YOLO26 nano 384",
    note: "COCO mAP ~40.9 — AGPL-3.0: TEST ONLY, cannot ship without a paid licence",
    config: models.objectDetection.YOLO26.NANO.SIZE_384.DEFAULT,
  },
  {
    key: "yolo26s-384",
    label: "YOLO26 small 384",
    note: "COCO mAP ~48.6 — AGPL-3.0: TEST ONLY",
    config: models.objectDetection.YOLO26.SMALL.SIZE_384.DEFAULT,
  },
];

// RN's SafeAreaView is iOS-only, and Android 15+ draws apps edge-to-edge, so the
// status bar and the 3-button/gesture bar overlap the UI. Fixed insets are enough
// for this throwaway spike (no safe-area library is installed in the dev build).
const TOP_INSET = Platform.OS === "android" ? (RNStatusBar.currentHeight ?? 28) + 4 : 0;
const BOTTOM_INSET = Platform.OS === "android" ? 56 : 0;

export default function App() {
  const [permission, requestPermission] = useCameraPermissions();
  // RF-DETR Nano first: SSDLite was measured and ruled out (docs §3.10).
  const [modelKey, setModelKey] = useState("rfdetr-nano");
  // Lives here (not in the screen) so switching models keeps every recorded trial in one report.
  const [trials, setTrials] = useState<Trial[]>([]);
  const [shutter, setShutter] = useState<Session["shutter"]>("not recorded");
  const [batteryStartPct, setBatteryStartPct] = useState<number | null>(null);
  const session: Session = {
    trials,
    shutter,
    batteryStartPct,
    onRecord: (t) => setTrials((prev) => [...prev, t]),
    onClear: () => setTrials([]),
    onShutter: setShutter,
    onBatteryStart: setBatteryStartPct,
  };
  const active = MODELS.find((m) => m.key === modelKey) ?? MODELS[0]!;

  if (!permission) {
    return <SafeAreaView style={styles.center}><Text>Loading camera permission...</Text></SafeAreaView>;
  }
  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.centerText}>
          This spike needs camera access to measure real on-device detection performance.
        </Text>
        <Button title="Grant camera permission" onPress={requestPermission} />
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.models}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {MODELS.map((m) => (
            <View key={m.key} style={styles.modelBtn}>
              <Button title={`${m.key === modelKey ? "● " : ""}${m.label}`} onPress={() => setModelKey(m.key)} />
            </View>
          ))}
        </ScrollView>
        <Text style={styles.note}>{active.note}</Text>
      </View>
      <ExecuTorchScreen key={active.key} config={active.config} modelKey={active.key} modelLabel={active.label} session={session} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000", paddingTop: TOP_INSET, paddingBottom: BOTTOM_INSET },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, gap: 16 },
  centerText: { textAlign: "center" },
  models: { backgroundColor: "#0F1F3D", paddingVertical: 6, paddingHorizontal: 8 },
  modelBtn: { marginRight: 8 },
  note: { color: "#d6e3e8", fontSize: 12, marginTop: 4 },
});
