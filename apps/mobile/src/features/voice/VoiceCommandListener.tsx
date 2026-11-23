import { useEffect } from "react";
import { ExpoSpeechRecognitionModule as Speech } from "expo-speech-recognition";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { useTextReading } from "@/features/reading/TextReadingProvider.tsx";
import { ListenLoop, type Recognizer } from "@/services/voice/listenLoop.ts";
import { notifyStopCommand, notifyStopGuidingCommand, setDictation, setVoiceProblem } from "./dictation.ts";
import { askPermission } from "@/features/permissions/askPermission.ts";

// Voice commands from any screen (PS10): "Read text", "Stop", "Repeat".
//
// Privacy: listening uses the phone's ON-DEVICE speech recognizer when it
// can. 2026-11-23 (user's choice): where it can't (no on-device recognizer,
// or no English model for it — found on the A35, where voice input then
// heard nothing at all), Cue uses Google's online recognition instead, so
// what is said goes to Google to be turned into text (the terms say so).
// It listens only while Cue is open and in the foreground; the microphone is
// asked for in setup, and again when the user asks to speak (e.g. "Say a
// destination") if it wasn't allowed.
//
// This file imports a native module that doesn't exist in Expo Go or Jest.
// Never import it directly — load it through ./loadVoiceCommandListener.ts.

/** Google's own recognizer, for online recognition (Samsung's default service may not do it). */
function onlineService(): string | undefined {
  try {
    return Speech.getSpeechRecognitionServices().includes("com.google.android.googlequicksearchbox") ? "com.google.android.googlequicksearchbox" : undefined;
  } catch {
    return undefined;
  }
}

const recognizer: Recognizer = {
  start: ({ lang, hints, onDevice }) =>
    Speech.start({
      lang,
      interimResults: true,
      continuous: true,
      maxAlternatives: 3,
      requiresOnDeviceRecognition: onDevice,
      ...(onDevice ? {} : { androidRecognitionServicePackage: onlineService() }),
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
    let available = false;
    let onDevice = false;
    try {
      available = Speech.isRecognitionAvailable() || onlineService() !== undefined;
      onDevice = Speech.supportsOnDeviceRecognition();
    } catch {
      available = false;
    }
    // eslint-disable-next-line no-console
    if (__DEV__ && !process.env.JEST_WORKER_ID) console.log(`[cue] voice: recognizer available=${available}, on-device=${onDevice}`);
    if (!available) {
      setVoiceProblem("unavailable");
      // eslint-disable-next-line no-console
      console.warn("[cue] Voice commands are off: this phone has no speech recognizer.");
      return;
    }
    setVoiceProblem(null);

    const loop = new ListenLoop({
      recognizer,
      cueIsSaying: () => speech.currentlySaying(),
      cueRecentlySaid: () => speech.recentlySaid(),
      // Developer log: what the recognizer heard (Metro / logcat), for tuning on the phone.
      onHeard: (transcripts) => {
        // eslint-disable-next-line no-console
        if (__DEV__ && !process.env.JEST_WORKER_ID) console.log("[cue] heard:", transcripts.join(" | "));
      },
      onDevice,
      allowOnline: true,
      onModeChange: () => {
        // eslint-disable-next-line no-console
        if (__DEV__ && !process.env.JEST_WORKER_ID) console.log("[cue] voice: on-device recognition unavailable, using online recognition");
      },
      // Developer log (Metro terminal): every listening step, to see why voice hears nothing.
      onDebug: (message) => {
        // eslint-disable-next-line no-console
        if (__DEV__ && !process.env.JEST_WORKER_ID) console.log(`[cue] voice: ${message}`);
      },
      onCommand: (command) => {
        if (command === "stopGuiding") {
          speech.stopAll();
          notifyStopGuidingCommand();
        } else if (command === "readText") void reader.readNow();
        else if (command === "stop") {
          reader.stop();
          notifyStopCommand();
        }
        else reader.repeat();
      },
    });

    // Step C: "Say a destination" hears the next phrase through this loop.
    // Not listening because the microphone was never allowed: ask now (the
    // user just asked to speak), then listen.
    setDictation(async (ms) => {
      if (!loop.listening) {
        const mic = await askPermission("mic", (line) => speech.speak(line, { interrupt: true }));
        if (mic !== "granted") {
          setVoiceProblem("noMicrophone");
          return null;
        }
        setVoiceProblem(null);
        loop.resume();
      }
      return loop.listenForText(ms);
    });

    let cancelled = false;
    let modelDownloadAsked = false;
    async function listenIfAllowed() {
      const mic = await services.permissions.getMicrophoneStatus();
      // eslint-disable-next-line no-console
      if (__DEV__ && !process.env.JEST_WORKER_ID) console.log(`[cue] voice: microphone ${mic}`);
      if (mic !== "granted" || cancelled) return;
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
