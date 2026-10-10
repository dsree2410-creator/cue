import { useEffect } from "react";
import { ExpoSpeechRecognitionModule as Speech } from "expo-speech-recognition";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { useTextReading } from "@/features/reading/TextReadingProvider.tsx";
import { ListenLoop, type Recognizer } from "@/services/voice/listenLoop.ts";
import { notifyStopCommand, setDictation } from "./dictation.ts";

// Voice commands from any screen (PS10): "Read text", "Stop", "Repeat".
//
// Privacy: listening uses the phone's ON-DEVICE speech recognizer only
// (requiresOnDeviceRecognition) — no audio leaves the phone. Where the
// phone has no on-device recognizer, voice commands stay off rather than
// stream the microphone to a server. It listens only while Cue is open and
// in the foreground, and only after the user granted the microphone in
// setup; it never asks for it itself.
//
// This file imports a native module that doesn't exist in Expo Go or Jest.
// Never import it directly — load it through ./loadVoiceCommandListener.ts.

const recognizer: Recognizer = {
  start: ({ lang, hints }) =>
    Speech.start({
      lang,
      interimResults: true,
      continuous: true,
      maxAlternatives: 3,
      requiresOnDeviceRecognition: true,
      contextualStrings: [...hints],
      // Google's recommendation for short commands on Android.
      androidIntentOptions: { EXTRA_LANGUAGE_MODEL: "web_search" },
    }),
  abort: () => Speech.abort(),
  onResult: (cb) => {
    const sub = Speech.addListener("result", (e) => cb({ isFinal: e.isFinal, transcripts: e.results.map((r) => r.transcript) }));
    return () => sub.remove();
  },
  onEnd: (cb) => {
    const sub = Speech.addListener("end", () => cb());
    return () => sub.remove();
  },
  onError: (cb) => {
    const sub = Speech.addListener("error", (e) => cb(e.error));
    return () => sub.remove();
  },
};

export function VoiceCommandListener() {
  const speech = useSpeechController();
  const reader = useTextReading();

  useEffect(() => {
    let onDevice = false;
    try {
      onDevice = Speech.isRecognitionAvailable() && Speech.supportsOnDeviceRecognition();
    } catch {
      onDevice = false;
    }
    if (!onDevice) {
      // eslint-disable-next-line no-console
      console.warn("[cue] Voice commands are off: this phone has no on-device speech recognizer.");
      return;
    }

    const loop = new ListenLoop({
      recognizer,
      cueIsSaying: () => speech.currentlySaying(),
      cueRecentlySaid: () => speech.recentlySaid(),
      // Developer log: what the recognizer heard (Metro / logcat), for tuning on the phone.
      onHeard: (transcripts) => {
        // eslint-disable-next-line no-console
        if (__DEV__ && !process.env.JEST_WORKER_ID) console.log("[cue] heard:", transcripts.join(" | "));
      },
      onCommand: (command) => {
        if (command === "readText") void reader.readNow();
        else if (command === "stop") {
          reader.stop();
          notifyStopCommand();
        }
        else reader.repeat();
      },
    });

    // Step C: "Say a destination" hears the next phrase through this loop.
    setDictation((ms) => loop.listenForText(ms));

    let cancelled = false;
    let modelDownloadAsked = false;
    async function listenIfAllowed() {
      if ((await services.permissions.getMicrophoneStatus()) !== "granted" || cancelled) return;
      loop.resume();
    }
    void listenIfAllowed();

    // Listen only in the foreground; a phone call or backgrounding pauses it.
    const unsubscribe = services.appLifecycle.addStateListener((state) => {
      if (state === "active") void listenIfAllowed();
      else loop.pause();
    });

    // If no English model is on the phone yet, ask Android to fetch one (once).
    const sub = Speech.addListener("error", (e) => {
      if (e.error !== "language-not-supported" || modelDownloadAsked || loop.stoppedFor !== "language-not-supported") return;
      modelDownloadAsked = true;
      Speech.androidTriggerOfflineModelDownload({ locale: "en-US" }).catch(() => {});
    });

    return () => {
      cancelled = true;
      setDictation(null);
      unsubscribe();
      sub.remove();
      loop.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
