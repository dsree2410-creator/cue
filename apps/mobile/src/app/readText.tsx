import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { File } from "expo-file-system";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { StatusAlert } from "@/components/ds/StatusAlert.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { activityLog, nowClock } from "@/state/activityLog.ts";
import { readCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";
import { TextCamera, type TextCameraHandle } from "@/features/reading/TextCamera.tsx";
import { looksTooDark, recognizeText, textRecognitionAvailable } from "@/features/reading/recognizeText.ts";
import { speechLanguageFor, toSpokenText, type Reading } from "@/services/perception/textReading.ts";

// PS9: point the phone at text, tap, hear it. English and Hindi via ML Kit,
// on the phone; the photo is deleted straight after.

type ScreenState =
  | { kind: "starting" }
  | { kind: "unavailable" }
  | { kind: "noCamera" }
  | { kind: "ready" }
  | { kind: "reading" }
  | { kind: "result"; reading: Reading }
  | { kind: "nothing"; message: string }
  | { kind: "error"; message: string };

const CAMERA_HEIGHT = 260;

function deletePhoto(uri: string) {
  try {
    new File(uri).delete();
  } catch {
    // Cache files are cleared by Android eventually.
  }
}

export default function ReadTextScreen() {
  const chrome = useAppChrome("readText");
  const speech = useSpeechController();
  const camera = useRef<TextCameraHandle>(null);
  const [available] = useState(textRecognitionAvailable);
  const [state, setState] = useState<ScreenState>({ kind: "starting" });
  const [cameraReady, setCameraReady] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    let cancelled = false;
    async function start() {
      if (!available) {
        setState({ kind: "unavailable" });
        speech.speak(readCopy.unavailable);
        return;
      }
      const status = await services.permissions.getCameraStatus();
      const granted = status === "granted" || (await services.permissions.requestCamera()) === "granted";
      if (cancelled) return;
      if (!granted) {
        setState({ kind: "noCamera" });
        speech.speak(readCopy.noCamera);
        return;
      }
      setState({ kind: "ready" });
      speech.speak(readCopy.spokenIntro);
    }
    void start();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function speakReading(reading: Reading) {
    speech.speak(readCopy.spokenResult(toSpokenText(reading)), { language: speechLanguageFor(reading) });
  }

  async function read() {
    if (busy.current || !cameraReady || !camera.current) return;
    busy.current = true;
    setState({ kind: "reading" });
    speech.speak(readCopy.reading);
    let uri: string | null = null;
    try {
      uri = await camera.current.takePhoto();
      if (!uri) throw new Error("No photo");
      const reading = await recognizeText(uri);
      if (reading.lines.length) {
        setState({ kind: "result", reading });
        speakReading(reading);
        activityLog.push({ tone: "info", title: readCopy.logTitle, detail: reading.lines.join(" / "), time: nowClock() });
      } else {
        const message = (await looksTooDark(uri)) ? readCopy.tooDark : readCopy.nothingFound;
        setState({ kind: "nothing", message });
        speech.speak(message);
        activityLog.push({ tone: "warning", title: readCopy.logNothing, detail: message, time: nowClock() });
      }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.warn("[cue] Text recognition failed:", err instanceof Error ? err.message : String(err));
      setState({ kind: "error", message: readCopy.failed });
      speech.speak(readCopy.failed);
    } finally {
      if (uri) deletePhoto(uri);
      busy.current = false;
    }
  }

  const showCamera = state.kind !== "starting" && state.kind !== "unavailable" && state.kind !== "noCamera";
  const reading = state.kind === "result" ? state.reading : null;
  const body = { fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, lineHeight: typography.fontSize.body * 1.55, color: colors.text.body } as const;

  return (
    <AppShell {...chrome}>
      <Text accessibilityRole="header" style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, lineHeight: 26 * 1.2, color: colors.text.heading }}>
        {readCopy.title}
      </Text>
      <Text style={body}>{readCopy.intro}</Text>
      <Text style={{ ...body, fontSize: typography.fontSize.sm, color: colors.text.muted }}>{readCopy.languages}</Text>

      {state.kind === "unavailable" ? <StatusAlert tone="warning" title="Not Available" detail={readCopy.unavailable} chevron={false} /> : null}
      {state.kind === "noCamera" ? <StatusAlert tone="warning" title="Camera Needed" detail={readCopy.noCamera} chevron={false} /> : null}

      {showCamera ? (
        <Pressable onPress={read} accessibilityRole="button" accessibilityLabel={readCopy.readButton} testID="read-camera">
          <TextCamera
            ref={camera}
            style={{ height: CAMERA_HEIGHT }}
            onReady={() => setCameraReady(true)}
            onError={() => setState({ kind: "error", message: readCopy.cameraFailed })}
          />
        </Pressable>
      ) : null}

      {state.kind === "reading" ? <Text style={body}>{readCopy.readingStatus}</Text> : null}

      {reading ? (
        <View testID="read-result" accessible style={{ borderRadius: 16, backgroundColor: colors.brand.navy, padding: 20, gap: 6 }}>
          <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.sm, color: "#E7ECF4" }}>{readCopy.readPrefix}</Text>
          {reading.lines.map((line, i) => (
            <Text key={i} style={{ fontFamily: typography.fontFamily.heading, fontSize: 20, lineHeight: 20 * 1.4, color: "#fff" }}>
              {line}
            </Text>
          ))}
        </View>
      ) : null}

      {state.kind === "nothing" ? <StatusAlert tone="warning" title="No Text Found" detail={state.message} chevron={false} /> : null}
      {state.kind === "error" ? <StatusAlert tone="danger" title="Couldn't Read" detail={state.message} chevron={false} /> : null}

      {showCamera ? (
        <View style={{ marginTop: "auto", gap: 12 }}>
          <Button tone="accent" size="lg" fullWidth icon="scan-text" onPress={read} disabled={!cameraReady || state.kind === "reading"}>
            {state.kind === "ready" ? readCopy.readButton : readCopy.readAgain}
          </Button>
          {reading ? (
            <Button tone="outline" size="md" fullWidth icon="rotate-ccw" onPress={() => speakReading(reading)}>
              {readCopy.repeat}
            </Button>
          ) : null}
        </View>
      ) : null}
    </AppShell>
  );
}
