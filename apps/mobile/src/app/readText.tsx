import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { StatusAlert } from "@/components/ds/StatusAlert.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { readCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";
import { TextCamera, type TextCameraHandle } from "@/features/reading/TextCamera.tsx";
import { textRecognitionAvailable } from "@/features/reading/recognizeText.ts";
import { useTextReading } from "@/features/reading/TextReadingProvider.tsx";

// PS9/PS10: point the phone at text, tap (or say "Read text"), hear it in
// the language it is written in. The reading itself is shared with the
// voice commands (features/reading/TextReadingProvider.tsx); this screen
// lends it its camera while open.

type Setup = "starting" | "unavailable" | "noCamera" | "ready";

const CAMERA_HEIGHT = 260;

export default function ReadTextScreen() {
  const chrome = useAppChrome("readText");
  const speech = useSpeechController();
  const reader = useTextReading();
  const camera = useRef<TextCameraHandle>(null);
  const [available] = useState(textRecognitionAvailable);
  const [setup, setSetup] = useState<Setup>("starting");
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function start() {
      if (!available) {
        setSetup("unavailable");
        speech.speak(readCopy.unavailable);
        return;
      }
      const status = await services.permissions.getCameraStatus();
      const granted = status === "granted" || (await services.permissions.requestCamera()) === "granted";
      if (cancelled) return;
      if (!granted) {
        setSetup("noCamera");
        speech.speak(readCopy.noCamera);
        return;
      }
      setSetup("ready");
      speech.speak(readCopy.spokenIntro);
    }
    void start();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // While this screen's camera is up, "Read text" (button or voice) uses it.
  useEffect(() => {
    if (!cameraReady) return;
    return reader.lendCamera({ takePhoto: () => camera.current?.takePhoto() ?? Promise.resolve(null) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraReady]);

  function read() {
    if (!cameraReady) return;
    void reader.readNow();
  }

  const { status } = reader;
  const showCamera = setup === "ready";
  const reading = status.kind === "result" ? status.reading : null;
  const body = { fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, lineHeight: typography.fontSize.body * 1.55, color: colors.text.body } as const;

  return (
    <AppShell {...chrome}>
      <Text accessibilityRole="header" style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, lineHeight: 26 * 1.2, color: colors.text.heading }}>
        {readCopy.title}
      </Text>
      <Text style={body}>{readCopy.intro}</Text>
      <Text style={{ ...body, fontSize: typography.fontSize.sm, color: colors.text.muted }}>{readCopy.languages}</Text>
      <Button tone="outline" size="sm" icon="volume-2" onPress={reader.testHindiVoice} accessibilityHint={readCopy.testHindiVoiceHint}>
        {readCopy.testHindiVoice}
      </Button>

      {setup === "unavailable" ? <StatusAlert tone="warning" title="Not Available" detail={readCopy.unavailable} chevron={false} /> : null}
      {setup === "noCamera" ? <StatusAlert tone="warning" title="Camera Needed" detail={readCopy.noCamera} chevron={false} /> : null}

      {showCamera ? (
        <Pressable onPress={read} accessibilityRole="button" accessibilityLabel={readCopy.readButton} testID="read-camera">
          <TextCamera ref={camera} style={{ height: CAMERA_HEIGHT }} onReady={() => setCameraReady(true)} onError={() => setCameraError(true)} />
        </Pressable>
      ) : null}
      {cameraError ? <StatusAlert tone="danger" title="Camera" detail={readCopy.cameraFailed} chevron={false} /> : null}

      {status.kind === "reading" ? <Text style={body}>{readCopy.readingStatus}</Text> : null}

      {reading ? (
        <View testID="read-result" accessible style={{ borderRadius: 16, backgroundColor: colors.brand.navy, padding: 20, gap: 6 }}>
          <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.sm, color: "#E7ECF4" }}>{readCopy.readPrefix}</Text>
          {reading.lines.map((line, i) => (
            <Text key={i} style={{ fontFamily: typography.fontFamily.heading, fontSize: 20, lineHeight: 20 * 1.4, color: "#fff" }}>
              {line.text}
            </Text>
          ))}
        </View>
      ) : null}

      {status.kind === "nothing" ? <StatusAlert tone="warning" title="No Text Found" detail={status.message} chevron={false} /> : null}
      {status.kind === "error" ? <StatusAlert tone="danger" title="Couldn't Read" detail={status.message} chevron={false} /> : null}

      {showCamera ? (
        <View style={{ marginTop: "auto", gap: 12 }}>
          <Button tone="accent" size="lg" fullWidth icon="scan-text" onPress={read} disabled={!cameraReady || status.kind === "reading"}>
            {reader.lastReading ? readCopy.readAgain : readCopy.readButton}
          </Button>
          <Button tone="danger" size="lg" fullWidth icon="square" onPress={reader.stop}>
            {readCopy.stop}
          </Button>
          {reader.lastReading ? (
            <Button tone="outline" size="md" fullWidth icon="rotate-ccw" onPress={reader.repeat}>
              {readCopy.repeat}
            </Button>
          ) : null}
        </View>
      ) : null}
    </AppShell>
  );
}
