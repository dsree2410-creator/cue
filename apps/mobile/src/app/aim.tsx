import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { Icon } from "@/components/ds/Icon.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { useTextReading } from "@/features/reading/TextReadingProvider.tsx";
import { readingText } from "@/services/perception/textReading.ts";
import { setupCopy } from "@/copy/index.ts";
import { persistSetupComplete } from "@/navigation/setupGate.ts";
import { services } from "@/services/container.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

// Setup step 2 (the last): a real reading with the phone camera (ML Kit),
// the same as "Read text" — no made-up sample text. The step can be passed
// whether or not text was found; it is practice, not a test. Continue
// finishes setup (the gesture-practice step was removed, 2026-11-23).
export default function AimScreen() {
  const chrome = useAppChrome("aim");
  const speech = useSpeechController();
  const reader = useTextReading();
  const [checked, setChecked] = useState(false);
  const busy = reader.status.kind === "reading";
  const read = reader.lastReading ? readingText(reader.lastReading) : "";

  async function aimNext() {
    if (!checked) {
      await reader.readNow();
      setChecked(true);
      return;
    }
    await persistSetupComplete();
    speech.speak(setupCopy.finishSetup((await services.permissions.getCameraStatus()) === "granted"), { interrupt: true });
    router.replace("/home");
  }

  return (
    <AppShell {...chrome}>
      <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, lineHeight: 26 * 1.2, color: colors.text.heading }}>Face a wall of text</Text>
      <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, lineHeight: typography.fontSize.body * 1.55, color: colors.text.body }}>
        Point the camera at a poster, a sign or a page. Cue will say what it can read.
      </Text>

      <View style={{ borderRadius: 16, backgroundColor: colors.brand.navy, padding: 26, gap: 14, alignItems: "center" }}>
        <Icon name="scan-line" size={40} color="#fff" />
        <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 21, color: "#fff" }}>{busy ? "Reading" : checked ? "Read" : "Ready"}</Text>
        <Text testID="aim-result" style={{ fontFamily: typography.fontFamily.body, fontSize: 17, lineHeight: 17 * 1.5, color: "#E7ECF4", textAlign: "center" }}>
          {busy ? "Hold still." : checked ? (read ? `"${read}"` : setupCopy.aimNothing) : "Point the camera at a sign or a page."}
        </Text>
      </View>

      <View style={{ marginTop: "auto", gap: 12 }}>
        <Button tone="primary" size="lg" fullWidth onPress={aimNext} disabled={busy}>
          {checked ? "Continue" : "Read what I see"}
        </Button>
        {checked ? (
          <Button tone="outline" size="md" fullWidth onPress={() => void reader.readNow()} disabled={busy}>
            Read again
          </Button>
        ) : null}
        <Button tone="ghost" size="md" fullWidth onPress={() => speech.speak(setupCopy.aimHelper, { interrupt: true })}>
          Ask a sighted helper
        </Button>
      </View>
    </AppShell>
  );
}
