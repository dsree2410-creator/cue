import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { Icon } from "@/components/ds/Icon.tsx";
import { StatusAlert } from "@/components/ds/StatusAlert.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { setupCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

export default function AimScreen() {
  const chrome = useAppChrome("aim");
  const speech = useSpeechController();
  const [checked, setChecked] = useState(false);
  const [readText, setReadText] = useState<string | null>(null);

  async function aimNext() {
    if (!checked) {
      const text = await services.textReader.readAimedText();
      setReadText(text);
      setChecked(true);
      speech.speak(setupCopy.aimReadingResult);
      return;
    }
    speech.speak(setupCopy.stepFourPractice);
    router.push("/practice");
  }

  return (
    <AppShell {...chrome}>
      <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, lineHeight: 26 * 1.2, color: colors.text.heading }}>Face a wall of text</Text>
      <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, lineHeight: typography.fontSize.body * 1.55, color: colors.text.body }}>
        Stand about a metre from a poster, a sign or a page. Cue will say what it can read.
      </Text>

      <View style={{ borderRadius: 16, backgroundColor: colors.brand.navy, padding: 26, gap: 14, alignItems: "center" }}>
        <Icon name="scan-line" size={40} color="#fff" />
        <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 21, color: "#fff" }}>{checked ? "Read" : "Reading"}</Text>
        <Text style={{ fontFamily: typography.fontFamily.body, fontSize: 17, lineHeight: 17 * 1.5, color: "#E7ECF4", textAlign: "center" }}>
          {checked ? `"${readText}"` : "Point your head at a sign or a page."}
        </Text>
      </View>

      {checked ? <StatusAlert tone="safe" title="Aim Looks Right" detail="Text is centred. The glasses are sitting straight." chevron={false} /> : null}

      <View style={{ marginTop: "auto", gap: 12 }}>
        <Button tone="primary" size="lg" fullWidth onPress={aimNext}>
          {checked ? "Aim is good" : "Read what I see"}
        </Button>
        <Button tone="ghost" size="md" fullWidth onPress={() => speech.speak(setupCopy.shareStatus)}>
          Ask a sighted helper
        </Button>
      </View>
    </AppShell>
  );
}
