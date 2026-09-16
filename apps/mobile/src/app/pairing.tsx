import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { ListRow } from "@/components/ds/ListRow.tsx";
import { VoiceStatus } from "@/components/ds/VoiceStatus.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { setupCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

type PairingState = "searching" | "found";

export default function PairingScreen() {
  const chrome = useAppChrome("pairing");
  const speech = useSpeechController();
  const [pairing, setPairing] = useState<PairingState>("searching");
  const [batteryPercent, setBatteryPercent] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function initialSearch() {
      speech.speak(setupCopy.searchingForGlasses);
      const result = await services.glasses.search();
      if (cancelled) return;
      setPairing("found");
      setBatteryPercent(result.batteryPercent ?? null);
      speech.speak(setupCopy.glassesFound);
    }
    void initialSearch();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function searchAgain() {
    setPairing("searching");
    setBatteryPercent(null);
    speech.speak(setupCopy.searchingForGlasses);
    const result = await services.glasses.search();
    setPairing("found");
    setBatteryPercent(result.batteryPercent ?? null);
    speech.speak(setupCopy.glassesFound);
  }

  async function pairConnect() {
    await services.glasses.connect();
    speech.speak(setupCopy.connectedStepThree);
    router.push("/aim");
  }

  return (
    <AppShell {...chrome}>
      <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, lineHeight: 26 * 1.2, color: colors.text.heading }}>
        {pairing === "searching" ? "Looking for your glasses" : "Glasses found"}
      </Text>
      <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, lineHeight: typography.fontSize.body * 1.55, color: colors.text.body }}>
        Hold the button on the right arm until you hear two tones.
      </Text>

      <VoiceStatus
        state={pairing === "searching" ? "listening" : "speaking"}
        title={pairing === "searching" ? "Searching" : "Ready to connect"}
        detail={pairing === "searching" ? "Keep the glasses within arm's reach." : "Tap Cue Glasses to connect."}
      />

      {pairing === "found" ? (
        <>
          <Text
            style={{
              fontFamily: typography.fontFamily.body,
              fontWeight: typography.fontWeight.bold,
              fontSize: typography.fontSize.xs,
              letterSpacing: 1.5,
              textTransform: "uppercase",
              color: colors.tealRamp[800],
            }}
          >
            Found nearby
          </Text>
          <View style={{ borderWidth: 1, borderColor: colors.border.subtle, borderRadius: 16, backgroundColor: colors.surface.card, overflow: "hidden" }}>
            <ListRow icon="glasses" tone="teal" title="Cue Glasses" detail={`Battery ${batteryPercent} percent`} chevron onPress={pairConnect} />
            <ListRow icon="headphones" tone="teal" title="Earphones" detail="Connected" chevron={false} />
          </View>
        </>
      ) : null}

      <View style={{ marginTop: "auto" }}>
        <Button tone="secondary" size="lg" fullWidth icon="refresh-cw" onPress={searchAgain}>
          Search again
        </Button>
      </View>
    </AppShell>
  );
}
