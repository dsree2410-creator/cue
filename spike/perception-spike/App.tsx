import { useState } from "react";
import { Button, SafeAreaView, ScrollView, StyleSheet, Text, View } from "react-native";
import { useCameraPermissions } from "expo-camera";
import { StatusBar } from "expo-status-bar";
import { models } from "react-native-executorch";
import { ExecuTorchScreen, type DetectorConfig } from "./src/ExecuTorchScreen";

// Each model downloads on first use (RF-DETR / YOLO are much larger than SSDLite),
// so the first tap on a new model needs internet and a wait.
const MODELS: { key: string; label: string; note: string; config: DetectorConfig }[] = [
  {
    key: "ssdlite",
    label: "SSDLite (current)",
    note: "COCO mAP 21.3 — baseline you already tested",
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

export default function App() {
  const [permission, requestPermission] = useCameraPermissions();
  const [modelKey, setModelKey] = useState(MODELS[0]!.key);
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
    <SafeAreaView style={styles.root}>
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
      <ExecuTorchScreen key={active.key} config={active.config} modelLabel={active.label} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, gap: 16 },
  centerText: { textAlign: "center" },
  models: { backgroundColor: "#0F1F3D", paddingVertical: 6, paddingHorizontal: 8 },
  modelBtn: { marginRight: 8 },
  note: { color: "#d6e3e8", fontSize: 12, marginTop: 4 },
});
