import { AccessibilityInfo } from "react-native";
import * as Speech from "expo-speech";
import type { AlertDetail } from "@cue/shared";
import type { FormattedAlert } from "./formatAlert.ts";

export type SpeechPriority = "emergency" | "danger" | "routine";

export interface SpeakOptions {
  priority?: SpeechPriority;
  /** Routine items older than this when their turn comes are dropped
   * rather than read late (Section 7) — meant for guiding alerts, which
   * arrive on a fixed cadence and go stale if TTS falls behind. */
  maxAgeMs?: number;
  /** Called once this sentence has been spoken (or stopped). Not called if
   * it is dropped unspoken: a later emergency line clears the queue, or it
   * went stale (maxAgeMs). Callers that must move on regardless need their
   * own fallback timer. */
  onDone?: () => void;
  /** A TTS voice language for this sentence only, e.g. "hi-IN" for text
   * read aloud in Hindi (PS9). Default: the app's preferred English voice. */
  language?: string;
  /** A specific installed TTS voice (identifier), e.g. a chosen Hindi voice (PS11). */
  voice?: string;
  /** Speaking rate; 1 is normal. */
  rate?: number;
}

interface QueueItem {
  text: string;
  priority: SpeechPriority;
  createdAt: number;
  maxAgeMs?: number;
  onDone?: () => void;
  language?: string;
  voice?: string;
  rate?: number;
}

export interface SpeechEngine {
  speak(text: string, opts: { language?: string; voice?: string; rate?: number; onDone: () => void; onStopped: () => void; onError: () => void }): void;
  stop(): void;
  getAvailableVoicesAsync?: () => Promise<{ language: string; identifier: string }[]>;
}

const defaultEngine: SpeechEngine = {
  speak: (text, { language, voice, rate, onDone, onStopped, onError }) => {
    Speech.speak(text, { language, voice, rate, onDone, onStopped, onError });
  },
  stop: () => Speech.stop(),
  getAvailableVoicesAsync: () => Speech.getAvailableVoicesAsync(),
};

/** M13: prefer an English (India) voice where the device reports one;
 * otherwise fall back to the device's default English voice (undefined
 * language = engine default). Cached after the first lookup. */
async function resolvePreferredLanguage(engine: SpeechEngine): Promise<string | undefined> {
  try {
    const voices = (await engine.getAvailableVoicesAsync?.()) ?? [];
    const enIn = voices.find((v) => v.language?.toLowerCase() === "en-in");
    return enIn?.language;
  } catch {
    return undefined;
  }
}

type Listener = (line: string) => void;

/**
 * Owns every sentence Cue speaks (Section 7). Writes each one to the
 * spoken-line strip (via subscribe) and to TTS — or, when TalkBack is on
 * and "duck under TalkBack" is enabled, through an accessibility
 * announcement instead of competing TTS, so only one voice speaks
 * (M4 — this is the concrete, verified-possible half of "duck"; see
 * docs/decisions.md M4 for what could not be built).
 */
export class SpeechController {
  private queue: QueueItem[] = [];
  private speaking = false;
  private currentPriority: SpeechPriority | null = null;
  private listeners = new Set<Listener>();
  private lastSpoken = "";
  private preferredLanguage: string | undefined;
  private languageResolved = false;
  private duckUnderTalkBack = true;
  private screenReaderEnabled = false;

  constructor(private engine: SpeechEngine = defaultEngine) {
    AccessibilityInfo.isScreenReaderEnabled().then((v) => {
      this.screenReaderEnabled = v;
    });
    AccessibilityInfo.addEventListener("screenReaderChanged", (v) => {
      this.screenReaderEnabled = v;
    });
  }

  setDuckUnderTalkBack(value: boolean): void {
    this.duckUnderTalkBack = value;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getLastSpoken(): string {
    return this.lastSpoken;
  }

  /** What Cue is saying right now, or null when silent. Voice commands use
   * it to tell Cue's own voice from the user's (PS10). */
  currentlySaying(): string | null {
    return this.speaking ? this.lastSpoken : null;
  }

  private recent: { text: string; at: number }[] = [];

  /** Everything Cue said in the last `windowMs` (and what it is saying now),
   * so a voice command can tell Cue's own words from the user's (PS11). */
  recentlySaid(windowMs = 15_000): string | null {
    const since = Date.now() - windowMs;
    this.recent = this.recent.filter((r) => r.at >= since);
    const texts = this.recent.map((r) => r.text);
    return texts.length ? texts.join(" ") : null;
  }

  /** Plain routine/danger/emergency speech — validation errors, navigation
   * confirmations, status lines. */
  speak(text: string, options: SpeakOptions = {}): void {
    const priority = options.priority ?? "routine";
    const item: QueueItem = { text, priority, createdAt: Date.now(), maxAgeMs: options.maxAgeMs, onDone: options.onDone, language: options.language, voice: options.voice, rate: options.rate };

    if (priority === "emergency") {
      this.queue = [];
      this.engine.stop();
      this.speaking = false;
      this.enqueueFront(item);
      return;
    }

    if (priority === "danger") {
      if (this.currentPriority === "routine") {
        this.engine.stop();
        this.speaking = false;
      }
      this.queue = this.queue.filter((q) => q.priority !== "routine");
      this.enqueueFront(item);
      return;
    }

    this.queue.push(item);
    this.pump();
  }

  /** Guiding alerts: wraps the sentence with the spatial-tone spoken prefix
   * exactly as the prototype does ('Tone, then: "Title. Sentence"') when
   * the setting is on — see docs/decisions.md M4 for why this is a spoken
   * placeholder rather than real stereo-panned audio (no native module in
   * Phase 2). Dropped instead of read late once stale (maxAgeMs). */
  speakAlert(alert: FormattedAlert, detail: AlertDetail, opts: { spatialTone: boolean; maxAgeMs?: number }): void {
    const prefix = opts.spatialTone ? "Tone, then: " : "";
    const text = `${prefix}"${alert.title}. ${alert.sentence}"`;
    this.speak(text, {
      priority: alert.tone === "danger" ? "danger" : "routine",
      maxAgeMs: opts.maxAgeMs ?? 4000,
    });
    void detail; // detail already baked into alert.sentence by formatAlert
  }

  stopAll(): void {
    this.queue = [];
    this.engine.stop();
    this.speaking = false;
    this.currentPriority = null;
  }

  private enqueueFront(item: QueueItem): void {
    this.queue.unshift(item);
    this.pump();
  }

  private pump(): void {
    if (this.speaking || this.queue.length === 0) return;
    const item = this.queue.shift()!;

    if (item.maxAgeMs !== undefined && Date.now() - item.createdAt > item.maxAgeMs) {
      this.pump();
      return;
    }

    this.speaking = true;
    this.currentPriority = item.priority;
    this.lastSpoken = item.text;
    this.recent.push({ text: item.text, at: Date.now() });
    this.listeners.forEach((l) => l(item.text));

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      this.speaking = false;
      this.currentPriority = null;
      item.onDone?.();
      this.pump();
    };

    // TalkBack reads announcements in its own voice — usually English — so a
    // sentence that needs a particular language or voice (Hindi text being
    // read aloud, PS12) always goes straight to TTS, TalkBack on or not.
    const needsOwnVoice = Boolean(item.language || item.voice);
    if (this.screenReaderEnabled && this.duckUnderTalkBack && !needsOwnVoice) {
      AccessibilityInfo.announceForAccessibility(item.text);
      // announceForAccessibility has no completion callback; approximate
      // with a short delay proportional to sentence length so the queue
      // doesn't race ahead of what TalkBack is still reading.
      const estimatedMs = Math.max(600, item.text.length * 55);
      setTimeout(finish, estimatedMs);
      return;
    }

    if (!this.languageResolved) {
      this.languageResolved = true;
      resolvePreferredLanguage(this.engine).then((lang) => {
        this.preferredLanguage = lang;
      });
    }

    this.engine.speak(item.text, {
      language: item.language ?? this.preferredLanguage,
      voice: item.voice,
      rate: item.rate,
      onDone: finish,
      onStopped: finish,
      onError: finish,
    });
  }
}
