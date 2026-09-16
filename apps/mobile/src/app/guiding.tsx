import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { StatusAlert } from "@/components/ds/StatusAlert.tsx";
import { VoiceStatus } from "@/components/ds/VoiceStatus.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { activityLog, nowClock } from "@/state/activityLog.ts";
import { formatAlert, type FormattedAlert } from "@/speech/formatAlert.ts";
import type { SavedPlaceRecord } from "@/services/contracts/backend.ts";
import { placeDetail } from "./places.tsx";
import { mainCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

interface LiveAlert extends FormattedAlert {
  time: string;
}

export default function GuidingScreen() {
  const speech = useSpeechController();
  const { placeId } = useLocalSearchParams<{ placeId?: string }>();

  const [place, setPlace] = useState<SavedPlaceRecord | null>(null);
  const [alerts, setAlerts] = useState<LiveAlert[]>([]);
  const [arrived, setArrived] = useState(false);
  const [glassesOn, setGlassesOn] = useState(services.glasses.getState() === "connected");

  const chrome = useAppChrome("guiding", {
    onStopGuiding: () => services.detection.stopGuiding(),
  });

  useEffect(() => {
    let cancelled = false;

    async function start() {
      const places = await services.places.listPlaces();
      const found = places.find((p) => p.id === placeId) ?? null;
      if (cancelled || !found) return;
      setPlace(found);

      const { alertDetail, spatialTone } = await services.settings.getSettings();
      services.detection.startGuiding(
        (detected) => {
          const formatted = formatAlert(detected, alertDetail);
          const entry: LiveAlert = { ...formatted, time: nowClock() };
          setAlerts((prev) => [entry, ...prev].slice(0, 4));
          activityLog.push({ tone: formatted.tone, title: formatted.title, detail: formatted.sentence, time: entry.time });
          speech.speakAlert(formatted, alertDetail, { spatialTone });
          if (formatted.kind === "arriving") setArrived(true);
        },
        () => {},
      );
    }

    void start();
    const unsubscribe = services.glasses.subscribe((state) => setGlassesOn(state === "connected"));
    return () => {
      cancelled = true;
      unsubscribe();
      services.detection.stopGuiding();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placeId]);

  const lastAlert = alerts[0];
  const voiceState = !glassesOn ? "muted" : arrived ? "arrived" : lastAlert ? "speaking" : "listening";
  const voiceTitle = !glassesOn ? "Guiding stopped" : arrived ? "Arrived" : lastAlert ? "Speaking" : "Listening";
  const voiceDetail = !glassesOn ? "Glasses disconnected. Use your cane." : place ? `Guiding to ${place.label}.` : "Guiding.";
  const etaLine = arrived ? "Arrived" : place ? (placeDetail(place).split("·").pop()?.trim() ?? "") : "";

  function repeatLast() {
    speech.speak(lastAlert ? mainCopy.repeating(lastAlert.title, lastAlert.sentence) : mainCopy.nothingToRepeat);
  }

  function stopGuiding() {
    services.detection.stopGuiding();
    speech.speak(mainCopy.guidingStopped);
    router.replace("/home");
  }

  return (
    <AppShell {...chrome} scroll={false}>
      <View style={{ flex: 1, gap: 16 }}>
        <VoiceStatus state={voiceState} title={voiceTitle} detail={voiceDetail} />

        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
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
            Live alerts
          </Text>
          <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.sm, color: colors.text.muted }}>{etaLine}</Text>
        </View>

        {alerts.map((alert, i) => (
          <StatusAlert
            key={`${alert.title}-${i}`}
            tone={alert.tone}
            title={alert.title}
            detail={alert.sentence}
            onPress={() => speech.speak(mainCopy.replaying(alert.title, alert.sentence))}
          />
        ))}

        {alerts.length === 0 ? (
          <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, color: colors.text.muted }}>
            Listening to the path. The first alert arrives in a moment.
          </Text>
        ) : null}

        <View style={{ marginTop: "auto", flexDirection: "row", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Button tone="primary" size="lg" fullWidth icon="rotate-ccw" onPress={repeatLast}>
              Repeat
            </Button>
          </View>
          <View style={{ flex: 1 }}>
            <Button tone="danger" size="lg" fullWidth icon="square" onPress={stopGuiding}>
              Stop
            </Button>
          </View>
        </View>
      </View>
    </AppShell>
  );
}
