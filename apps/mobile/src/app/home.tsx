import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { Card } from "@/components/ds/Card.tsx";
import { ListRow } from "@/components/ds/ListRow.tsx";
import { Badge } from "@/components/ds/Badge.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useExitOnDoubleBack } from "@/navigation/useExitOnDoubleBack.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { readSetupComplete } from "@/navigation/setupGate.ts";
import { mainCopy } from "@/copy/index.ts";
import type { GlassesConnectionState } from "@/services/contracts/simulated.ts";
import type { AlertDetail } from "@cue/shared";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

const VERBOSITY_LABEL: Record<AlertDetail, string> = { brief: "Brief", normal: "Normal", detailed: "Detailed" };

export default function HomeScreen() {
  const onRequestExitApp = useExitOnDoubleBack();
  const chrome = useAppChrome("home", { onRequestExitApp });
  const speech = useSpeechController();

  const [glassesState, setGlassesState] = useState<GlassesConnectionState>(services.glasses.getState());
  const [verbosity, setVerbosity] = useState<AlertDetail>("normal");
  const [setupComplete, setSetupComplete] = useState(true);
  const [contactName, setContactName] = useState("your contact");

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      async function load() {
        const [settings, complete, contact] = await Promise.all([services.settings.getSettings(), readSetupComplete(), services.emergencyContact.getContact()]);
        if (cancelled) return;
        setVerbosity(settings.alertDetail);
        setSetupComplete(complete);
        setContactName(contact?.name ?? "your contact");
      }
      void load();
      const unsubscribe = services.glasses.subscribe(setGlassesState);
      return () => {
        cancelled = true;
        unsubscribe();
      };
    }, []),
  );

  const glassesOn = glassesState === "connected";
  const launchLine = `"Cue is on. ${glassesOn ? "Camera connected" : "Camera off"}, earphones connected. Read aloud is on."`;

  async function toggleGlasses() {
    if (!setupComplete) {
      router.push("/permissions");
      return;
    }
    if (glassesOn) {
      await services.glasses.disconnect();
      services.detection.stopGuiding();
      speech.speak(mainCopy.glassesDisconnected);
    } else {
      await services.glasses.connect();
      speech.speak(mainCopy.glassesReconnected);
    }
  }

  function goSearch() {
    speech.speak(mainCopy.whereTo);
    router.push("/search");
  }

  function goCurrency() {
    speech.speak(mainCopy.holdNoteInView);
    router.push("/currency");
  }

  function goSos() {
    speech.speak(mainCopy.emergencyHoldTarget(contactName));
    router.push("/sos");
  }

  function goSettings() {
    speech.speak(mainCopy.settingsAlertDetailIs(VERBOSITY_LABEL[verbosity]));
    router.push("/settings");
  }

  return (
    <AppShell {...chrome}>
      <Card tone="brand" padding="lg">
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
          Spoken on launch
        </Text>
        <Text style={{ marginTop: 10, fontFamily: typography.fontFamily.heading, fontSize: 21, lineHeight: 21 * 1.35, color: "#fff" }}>{launchLine}</Text>
      </Card>

      <Button tone="secondary" size="lg" fullWidth icon="navigation" onPress={goSearch}>
        Start guiding
      </Button>

      <View style={{ flexDirection: "row", gap: 14 }}>
        <View style={{ flex: 1 }}>
          <Button tone="accent" size="md" fullWidth icon="banknote" onPress={goCurrency}>
            Read a note
          </Button>
        </View>
        <View style={{ flex: 1 }}>
          <Button tone="danger" size="md" fullWidth icon="phone" onPress={goSos}>
            Emergency call
          </Button>
        </View>
      </View>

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
        Status
      </Text>
      <View style={{ borderWidth: 1, borderColor: colors.border.subtle, borderRadius: 16, backgroundColor: colors.surface.card, overflow: "hidden" }}>
        {setupComplete ? (
          <ListRow
            icon="glasses"
            tone={glassesOn ? "teal" : "amber"}
            title="Glasses"
            detail={glassesOn ? "Battery 82 percent" : "Guiding has stopped"}
            chevron={false}
            trailing={<Badge tone={glassesOn ? "safe" : "danger"}>{glassesOn ? "On" : "Off"}</Badge>}
            onPress={toggleGlasses}
          />
        ) : (
          <ListRow
            icon="glasses"
            tone="amber"
            title="Glasses"
            detail="Finish setup to connect"
            trailing={<Badge tone="warning">Needed</Badge>}
            onPress={toggleGlasses}
          />
        )}
        <ListRow icon="headphones" tone="teal" title="Earphones" detail="Connected" chevron={false} />
        <ListRow icon="volume-2" title="Alert detail" detail={VERBOSITY_LABEL[verbosity]} onPress={goSettings} />
      </View>
    </AppShell>
  );
}
