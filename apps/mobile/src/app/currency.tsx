import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { StatusAlert } from "@/components/ds/StatusAlert.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import type { CurrencyReadResult } from "@/services/contracts/simulated.ts";
import { mainCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

export default function CurrencyScreen() {
  const chrome = useAppChrome("currency");
  const speech = useSpeechController();
  const [note, setNote] = useState<CurrencyReadResult | null>(null);

  async function readNote() {
    const result = await services.currency.readNote();
    setNote(result);
    speech.speak(mainCopy.noteReadResult(result.amount, result.lowConfidence));
  }

  return (
    <AppShell {...chrome}>
      <View style={{ borderRadius: 16, backgroundColor: colors.brand.navy, paddingVertical: 34, paddingHorizontal: 24, alignItems: "center", gap: 12 }}>
        <Text
          style={{
            fontFamily: typography.fontFamily.body,
            fontWeight: typography.fontWeight.bold,
            fontSize: typography.fontSize.xs,
            letterSpacing: 1.5,
            textTransform: "uppercase",
            color: colors.brand.amber,
          }}
        >
          Spoken first
        </Text>
        <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 56, lineHeight: 56, color: "#fff" }}>{note ? note.amount : "—"}</Text>
        <Text style={{ fontFamily: typography.fontFamily.body, fontSize: 17, color: "#E7ECF4" }}>{note ? mainCopy.noteHintAfterRead : mainCopy.noteHintBeforeRead}</Text>
      </View>

      {note ? (
        <StatusAlert
          tone={note.lowConfidence ? "warning" : "info"}
          title={note.lowConfidence ? mainCopy.alertTitles.lowConfidence : mainCopy.alertTitles.confidenceHigh}
          detail={note.lowConfidence ? mainCopy.lowConfidenceDetail : mainCopy.confidenceHighDetail}
          chevron={false}
        />
      ) : null}

      <View style={{ marginTop: "auto", gap: 12 }}>
        <Button tone="secondary" size="lg" fullWidth icon="rotate-ccw" onPress={readNote}>
          {note ? "Read again" : "Read the note"}
        </Button>
        <Button tone="ghost" size="md" fullWidth onPress={() => router.replace("/home")}>
          Back to home
        </Button>
      </View>
    </AppShell>
  );
}
