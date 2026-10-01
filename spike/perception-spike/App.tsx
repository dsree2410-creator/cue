import { Button, SafeAreaView, StyleSheet, Text } from "react-native";
import { useCameraPermissions } from "expo-camera";
import { StatusBar } from "expo-status-bar";
import { ExecuTorchScreen } from "./src/ExecuTorchScreen";

export default function App() {
  const [permission, requestPermission] = useCameraPermissions();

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
      <ExecuTorchScreen />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, gap: 16 },
  centerText: { textAlign: "center" },
});
