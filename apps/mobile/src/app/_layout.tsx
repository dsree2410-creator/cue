import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SpeechProvider } from "@/speech/SpeechProvider.tsx";

export default function RootLayout() {
  return (
    <SpeechProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }} />
    </SpeechProvider>
  );
}
