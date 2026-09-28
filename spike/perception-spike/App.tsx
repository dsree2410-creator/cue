import { useState } from "react";
import { Button, SafeAreaView, StyleSheet, Text, View } from "react-native";
import { useCameraPermissions } from "expo-camera";
import { StatusBar } from "expo-status-bar";
import { ExecuTorchScreen } from "./src/ExecuTorchScreen.tsx";
import { FastTFLiteScreen } from "./src/FastTFLiteScreen.tsx";

type Screen = "executorch" | "fast-tflite";

export default function App() {
  const [permission, requestPermission] = useCameraPermissions();
  const [screen, setScreen] = useState<Screen>("executorch");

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
      <View style={styles.tabs}>
        <Button title="ExecuTorch (primary)" onPress={() => setScreen("executorch")} />
        <Button title="fast-tflite (alternate)" onPress={() => setScreen("fast-tflite")} />
      </View>
      {screen === "executorch" ? <ExecuTorchScreen /> : <FastTFLiteScreen />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, gap: 16 },
  centerText: { textAlign: "center" },
  tabs: { flexDirection: "row", justifyContent: "space-around", backgroundColor: "#0F1F3D", paddingVertical: 8 },
});
