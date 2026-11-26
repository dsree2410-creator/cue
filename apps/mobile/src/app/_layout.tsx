import { useEffect, useState } from "react";
import { Stack, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SpeechProvider } from "@/speech/SpeechProvider.tsx";
import { TextReadingProvider } from "@/features/reading/TextReadingProvider.tsx";
import { loadVoiceCommandListener } from "@/features/voice/loadVoiceCommandListener.ts";
import { onSessionLost } from "@/services/real/savedLogin.ts";
import { GlassesPermissionAsker } from "@/features/guiding/GlassesPermissionAsker.tsx";
import { resetAccountState } from "@/state/resetAccountState.ts";

export default function RootLayout() {
  // PS10: "Read text" / "Stop" / "Repeat" work from every screen.
  const [VoiceCommands] = useState(loadVoiceCommandListener);
  const router = useRouter();

  // The login is gone (not just offline): a screen's request found no session
  // and none saved to restore. Open the signed-out screens once, instead of
  // every screen failing on its own.
  useEffect(() => {
    let last = 0;
    return onSessionLost(() => {
      const now = Date.now();
      if (now - last < 3000) return;
      last = now;
      resetAccountState();
      router.replace("/welcome");
    });
  }, [router]);
  return (
    <SpeechProvider>
      <TextReadingProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false }} />
        {VoiceCommands ? <VoiceCommands /> : null}
        <GlassesPermissionAsker />
      </TextReadingProvider>
    </SpeechProvider>
  );
}
