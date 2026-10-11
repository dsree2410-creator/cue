import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { File } from "expo-file-system";
import { QUIET_AFTER_STOP_MS } from "@/speech/SpeechController.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { activityLog, nowClock } from "@/state/activityLog.ts";
import { readCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";
import { looksTooDark, recognizeText, textRecognitionAvailable } from "./recognizeText.ts";
import { readingScore, readingText, toSpokenSegments, type Reading } from "@/services/perception/textReading.ts";
import type { Size } from "@/services/perception/guide.ts";
import { cropToGuide } from "./cropToGuide.ts";
import { HINDI_RATE, HINDI_VOICE_TEST, hindiVoice } from "@/speech/voices.ts";
import type { TextCameraHandle, TextCameraProps } from "./TextCamera.tsx";

// Text recognition available from anywhere (PS10). "Read text" — said aloud,
// or the button — takes one photo, reads it and speaks it; "Stop" silences
// Cue; "Repeat" says the last reading again.
//
// Android lets one screen use the camera at a time, so the photo comes from
// whichever camera is already open (the Text recognition screen's, or
// Guiding's), and only when none is does this open a small camera card of
// its own for the moment it takes.

export interface Photo {
  uri: string;
  /** The preview's size on screen, to find the guide box in the photo (PS13). */
  view?: Size;
}

export interface PhotoSource {
  /** A photo, or null if the camera isn't ready. */
  takePhoto(): Promise<Photo | null>;
}

export type ReadStatus =
  | { kind: "idle" }
  | { kind: "reading" }
  | { kind: "result"; reading: Reading }
  | { kind: "nothing"; message: string }
  | { kind: "error"; message: string };

export interface TextReadingApi {
  status: ReadStatus;
  lastReading: Reading | null;
  /** Scan what the camera sees now and read it aloud (stops anything Cue is saying first). */
  readNow(): Promise<void>;
  /** Stop speaking at once. A reading still in progress is shown but not spoken. */
  stop(): void;
  /** Say the last successful reading again. */
  repeat(): void;
  /** Speak a fixed Hindi sentence with the chosen Hindi voice (PS12). */
  testHindiVoice(): void;
  /** A screen that has the camera open lends it for reading; returns the "give it back" function. */
  lendCamera(source: PhotoSource): () => void;
}

const TextReadingContext = createContext<TextReadingApi | null>(null);

export function useTextReading(): TextReadingApi {
  const api = useContext(TextReadingContext);
  if (!api) throw new Error("useTextReading must be used inside TextReadingProvider");
  return api;
}

/** For screens that may render outside the provider in tests (e.g. Guiding's camera). */
export function useOptionalTextReading(): TextReadingApi | null {
  return useContext(TextReadingContext);
}

const CAMERA_READY_TIMEOUT_MS = 6000;
/** Pause before the second photo, so it isn't the same blur as the first. */
const SECOND_LOOK_DELAY_MS = 250;

/** Hindi readings, and photos where nothing was found, get a second photo (PS13). */
export function needsSecondLook(reading: Reading): boolean {
  return reading.lines.length === 0 || reading.lines.some((l) => l.language === "hindi");
}
const PHOTO_TIMEOUT_MS = 8000;

function withTimeout<T>(promise: Promise<T>, ms: number, what: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${what} timed out`)), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e: unknown) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

function deletePhoto(uri: string) {
  try {
    new File(uri).delete();
  } catch {
    // Cache files are cleared by Android eventually.
  }
}

export function TextReadingProvider({ children }: { children: ReactNode }) {
  const speech = useSpeechController();
  const [status, setStatus] = useState<ReadStatus>({ kind: "idle" });
  const [lastReading, setLastReading] = useState<Reading | null>(null);
  const lastReadingRef = useRef<Reading | null>(null);
  const lent = useRef<PhotoSource[]>([]);
  const busy = useRef(false);
  // Bumped by stop(): a reading that finishes after "Stop" is shown, not spoken.
  const generation = useRef(0);

  // The provider's own camera card, open only while it takes a photo.
  const [cardOpen, setCardOpen] = useState(false);
  const card = useRef<TextCameraHandle>(null);
  const cardReady = useRef<(() => void) | null>(null);

  /** Speak a reading, each language in its own voice (PS10/PS11). Nothing if Stop came first. */
  async function speakReading(reading: Reading, forGeneration: number) {
    const segments = toSpokenSegments(reading);
    const hindi = segments.some((s) => s.language === "hindi") ? await hindiVoice() : null;
    if (forGeneration !== generation.current) return;
    speech.speak(readCopy.saysPrefix);
    let toldNoHindiVoice = false;
    for (const segment of segments) {
      if (segment.language === "english") {
        speech.speak(segment.text);
      } else if (hindi) {
        devLog("Hindi:", hindi.voice, "|", segment.text);
        speech.speak(segment.text, { language: hindi.language, voice: hindi.voice, rate: HINDI_RATE });
      } else if (!toldNoHindiVoice) {
        // Never let an English voice mangle Hindi: say why it isn't read aloud (it's still on screen).
        toldNoHindiVoice = true;
        speech.speak(readCopy.noHindiVoice);
      }
    }
  }

  /**
   * Borrow a camera for one reading: the one already open, else the camera
   * card, kept open until every photo for this reading is taken.
   */
  async function withCamera<T>(run: (take: () => Promise<Photo | null>) => Promise<T>): Promise<T> {
    const source = lent.current[lent.current.length - 1];
    if (source) return run(() => withTimeout(source.takePhoto(), PHOTO_TIMEOUT_MS, "Taking a photo"));

    const status = await services.permissions.getCameraStatus();
    const granted = status === "granted" || (await services.permissions.requestCamera()) === "granted";
    if (!granted) throw new CameraRefused();
    const ready = new Promise<void>((resolve) => {
      cardReady.current = resolve;
    });
    setCardOpen(true);
    try {
      await withTimeout(ready, CAMERA_READY_TIMEOUT_MS, "Opening the camera");
      return await run(() => withTimeout(card.current?.takePhoto() ?? Promise.resolve(null), PHOTO_TIMEOUT_MS, "Taking a photo"));
    } finally {
      cardReady.current = null;
      setCardOpen(false);
    }
  }

  /** Read one photo: only the part inside the guide box (PS13), in its own language. */
  async function readShot(photo: Photo | null, toDelete: string[]): Promise<{ reading: Reading; uri: string }> {
    if (!photo) throw new Error("No photo");
    toDelete.push(photo.uri);
    const crop = await cropToGuide(photo.uri, photo.view ?? null);
    if (crop) toDelete.push(crop.uri);
    if (crop?.closeUp) toDelete.push(crop.closeUp.uri);
    const reading = await recognizeText(crop?.uri ?? photo.uri, crop?.size ?? null, crop?.closeUp ?? null);
    devLog("read:", readingText(reading) || "(nothing)", "| score", readingScore(reading).toFixed(1));
    return { reading, uri: photo.uri };
  }

  async function readNow() {
    if (busy.current) return;
    if (!textRecognitionAvailable()) {
      setStatus({ kind: "error", message: readCopy.unavailable });
      speech.speak(readCopy.unavailable);
      return;
    }
    busy.current = true;
    const myGeneration = ++generation.current;
    speech.stopAll();
    setStatus({ kind: "reading" });
    speech.speak(readCopy.reading);
    const toDelete: string[] = [];
    try {
      const { reading, uri } = await withCamera(async (take) => {
        const first = await readShot(await take(), toDelete);
        // Hindi (and an empty first look) gets a second photo a moment later;
        // the more confident reading wins, so one blurred frame can't spoil it (PS13).
        if (!needsSecondLook(first.reading) || myGeneration !== generation.current) return first;
        await new Promise((r) => setTimeout(r, SECOND_LOOK_DELAY_MS));
        try {
          const second = await readShot(await take(), toDelete);
          return readingScore(second.reading) > readingScore(first.reading) ? second : first;
        } catch {
          return first;
        }
      });
      const silenced = myGeneration !== generation.current;
      if (reading.lines.length) {
        lastReadingRef.current = reading;
        setLastReading(reading);
        setStatus({ kind: "result", reading });
        activityLog.push({ tone: "info", title: readCopy.logTitle, detail: readingText(reading), time: nowClock() });
        if (!silenced) await speakReading(reading, myGeneration);
      } else {
        const message = (await looksTooDark(uri)) ? readCopy.tooDark : readCopy.nothingFound;
        setStatus({ kind: "nothing", message });
        activityLog.push({ tone: "warning", title: readCopy.logNothing, detail: message, time: nowClock() });
        if (!silenced) speech.speak(message);
      }
    } catch (err) {
      const message = err instanceof CameraRefused ? readCopy.noCamera : readCopy.failed;
      if (!(err instanceof CameraRefused)) {
        // eslint-disable-next-line no-console
        console.warn("[cue] Text recognition failed:", err instanceof Error ? err.message : String(err));
      }
      setStatus({ kind: "error", message });
      if (myGeneration === generation.current) speech.speak(message);
    } finally {
      toDelete.forEach(deletePhoto);
      busy.current = false;
    }
  }

  // "Stop" (voice or button) silences everything Cue is saying — a reading,
  // an obstacle description, a direction — and keeps automatic descriptions
  // quiet for a few seconds so the next one doesn't start straight away.
  // Critical hazards and turns still get through.
  function stop() {
    generation.current += 1;
    speech.stopAll({ quietMs: QUIET_AFTER_STOP_MS });
  }

  function repeat() {
    const reading = lastReadingRef.current;
    generation.current += 1;
    speech.stopAll();
    if (reading) void speakReading(reading, generation.current);
    else speech.speak(readCopy.nothingToRepeat);
  }

  async function testHindiVoice() {
    generation.current += 1;
    speech.stopAll();
    const hindi = await hindiVoice();
    devLog("Hindi voice test:", hindi ? hindi.voice : "none installed");
    if (!hindi) speech.speak(readCopy.noHindiVoice);
    else speech.speak(HINDI_VOICE_TEST, { language: hindi.language, voice: hindi.voice, rate: HINDI_RATE });
  }

  function lendCamera(source: PhotoSource): () => void {
    lent.current = [...lent.current, source];
    return () => {
      lent.current = lent.current.filter((s) => s !== source);
    };
  }

  // Latest functions without re-creating the context value on every render.
  const fns = useRef({ readNow, stop, repeat, testHindiVoice, lendCamera });
  useEffect(() => {
    fns.current = { readNow, stop, repeat, testHindiVoice, lendCamera };
  });
  const api = useMemo<TextReadingApi>(
    () => ({
      status,
      lastReading,
      readNow: () => fns.current.readNow(),
      stop: () => fns.current.stop(),
      repeat: () => fns.current.repeat(),
      testHindiVoice: () => void fns.current.testHindiVoice(),
      lendCamera: (s) => fns.current.lendCamera(s),
    }),
    [status, lastReading],
  );

  return (
    <TextReadingContext.Provider value={api}>
      {children}
      {cardOpen ? <CameraCard cameraRef={card} onReady={() => cardReady.current?.()} /> : null}
    </TextReadingContext.Provider>
  );
}

class CameraRefused extends Error {}

/** Developer log (Metro / logcat, dev builds only): what is spoken in Hindi and with which voice. */
function devLog(...parts: unknown[]) {
  // eslint-disable-next-line no-console
  if (__DEV__ && !process.env.JEST_WORKER_ID) console.log("[cue]", ...parts);
}

/** The small camera card shown while a voice command takes its photo. */
function CameraCard({ cameraRef, onReady }: { cameraRef: React.RefObject<TextCameraHandle | null>; onReady: () => void }) {
  // Loaded only when needed: expo-camera is native.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { TextCamera } = require("./TextCamera.tsx") as { TextCamera: (p: TextCameraProps) => ReactNode };
  return (
    <View style={styles.card} testID="reading-camera-card" accessibilityLiveRegion="polite">
      <TextCamera ref={cameraRef} onReady={onReady} style={styles.preview} />
      <Text style={styles.label}>{readCopy.readingStatus}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 96,
    borderRadius: 16,
    padding: 10,
    gap: 8,
    backgroundColor: colors.brand.navy,
  },
  preview: { height: 140 },
  label: { fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, color: "#fff", textAlign: "center" },
});
