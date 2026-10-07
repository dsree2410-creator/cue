import { useState } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SpeechProvider } from "@/speech/SpeechProvider.tsx";
import { TextReadingProvider } from "@/features/reading/TextReadingProvider.tsx";
import { loadVoiceCommandListener } from "@/features/voice/loadVoiceCommandListener.ts";

export default function RootLayout() {
  // PS10: "Read text" / "Stop" / "Repeat" work from every screen.
  const [VoiceCommands] = useState(loadVoiceCommandListener);
  return (
    <SpeechProvider>
      <TextReadingProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false }} />
        {VoiceCommands ? <VoiceCommands /> : null}
      </TextReadingProvider>
    </SpeechProvider>
  );
}
