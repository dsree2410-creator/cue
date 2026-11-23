import * as Speech from "expo-speech";
import type { AlertDetail } from "@cue/shared";
import type { FormattedAlert } from "./formatAlert.ts";

/**
 * Who goes first (final-submission rework). Highest first:
 *  - emergency: SOS. Interrupts everything and clears the queue.
 *  - danger: an imminent hazard right in front of the user. Interrupts turns
 *    and routine speech; a turn it cuts off is told (onInterrupted) so it can
 *    be said again.
 *  - turn: a navigation instruction the user must act on. Interrupts routine
 *    speech, is never dropped by it, and is queued ahead of it.
 *  - routine: everything else — obstacle descriptions, status, screen speech.
 */
export type SpeechPriority = "emergency" | "danger" | "turn" | "routine";

const RANK: Record<SpeechPriority, number> = { emergency: 0, danger: 1, turn: 2, routine: 3 };

/** After the user says "Stop", automatic routine speech (obstacle descriptions) stays quiet this long. */
export const QUIET_AFTER_STOP_MS = 8000;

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
  /** Not asked for by the user (obstacle descriptions, guidance status): held back for a while after "Stop". */
  automatic?: boolean;
  /** The user started something new: stop routine speech already playing or queued, then say this. */
  interrupt?: boolean;
  /** Cut off (or dropped) by something more urgent before it finished. */
  onInterrupted?: () => void;
}

interface QueueItem {
  text: string;
  priority: SpeechPriority;
  createdAt: number;
  maxAgeMs?: number;
  onDone?: () => void;
  onInterrupted?: () => void;
  language?: string;
  voice?: string;
  rate?: number;
  automatic: boolean;
}

export interface SpeechEngine {
  speak(text: string, opts: { language?: string; voice?: string; rate?: number; onDone: () => void; onStopped: () => void; onError: () => void }): void;
  stop(): void;
  getAvailableVoicesAsync?: () => Promise<{ language: string; identifier: string }[]>;
}

const defaultEngine: SpeechEngine = {
  speak: (text, { language, voice, rate, onDone, onStopped, onError }) => {
    Speech.speak(text, {
      language,
      voice,
      rate,
      onDone,
      onStopped,
      onError: (err) => {
        // The one clue when Cue goes quiet on a phone (no TTS engine, engine busy…).
        // eslint-disable-next-line no-console
        console.warn("[cue] Speech failed:", err instanceof Error ? err.message : String(err), "—", text.slice(0, 60));
        onError();
      },
    });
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
 * "You were cut off" runs after the interrupting sentence has started, so
 * whatever it queues (a fresh turn reminder) lines up behind the hazard
 * instead of starting first and being cut off again.
 */
function later(fn: (() => void) | undefined): void {
  if (fn) void Promise.resolve().then(fn);
}

/**
 * Owns every sentence Cue speaks (Section 7): one queue, one sentence at a
 * time, ordered by priority (see SpeechPriority). Writes each one to the
 * spoken-line strip (via subscribe) and speaks it with Cue's own voice (TTS).
 *
 * Always Cue's own voice, TalkBack on or off (final submission). Handing
 * sentences to TalkBack as accessibility announcements (the old "duck under
 * TalkBack" mode, on by default) left navigation silent for TalkBack users:
 * announcements can't be stopped or prioritised, and recent Android
 * versions drop them. Assistive apps used with TalkBack (Lookout, Seeing AI)
 * speak with their own voice the same way.
 */
export class SpeechController {
  private queue: QueueItem[] = [];
  /** The sentence playing now. Its engine callbacks only count while it is still current. */
  private current: QueueItem | null = null;
  private listeners = new Set<Listener>();
  private lastSpoken = "";
  private preferredLanguage: string | undefined;
  private languageResolved = false;
  private quietUntil = 0;

  constructor(private engine: SpeechEngine = defaultEngine) {}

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
    return this.current ? this.current.text : null;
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

  speak(text: string, options: SpeakOptions = {}): void {
    const priority = options.priority ?? "routine";
    const item: QueueItem = {
      text,
      priority,
      createdAt: Date.now(),
      maxAgeMs: options.maxAgeMs,
      onDone: options.onDone,
      onInterrupted: options.onInterrupted,
      language: options.language,
      voice: options.voice,
      rate: options.rate,
      automatic: options.automatic ?? false,
    };
    // Shortly after "Stop", background chatter stays quiet; hazards, turns and what the user asks for don't.
    if (item.automatic && priority === "routine" && Date.now() < this.quietUntil) return;

    if (priority === "emergency") {
      this.queue = [];
      this.cutCurrent(() => true);
    } else if (priority === "danger") {
      // Stale obstacle descriptions go; turns and what the user asked for wait behind the hazard.
      this.dropQueued((q) => q.priority === "routine" && q.automatic);
      this.cutCurrent((c) => RANK[c.priority] > RANK.danger);
    } else if (priority === "turn") {
      this.cutCurrent((c) => c.priority === "routine");
    } else if (options.interrupt) {
      this.dropQueued((q) => q.priority === "routine");
      this.cutCurrent((c) => c.priority === "routine");
    }
    this.enqueue(item);
    this.pump();
  }

  /** Obstacle alerts from the camera. Critical ones (imminent, in the way) are "danger"; the rest routine,
   * unless `priority` says otherwise (Guiding puts every obstacle before directions). */
  speakAlert(alert: FormattedAlert, detail: AlertDetail, opts: { critical: boolean; maxAgeMs?: number; priority?: SpeechPriority }): void {
    this.speak(`${alert.title}. ${alert.sentence}`, {
      priority: opts.priority ?? (opts.critical ? "danger" : "routine"),
      automatic: true,
      maxAgeMs: opts.maxAgeMs ?? 4000,
    });
    void detail; // detail already baked into alert.sentence by formatAlert
  }

  /**
   * Silence now: stop the sentence playing and everything queued. With
   * `quietMs` (the user said "Stop"), automatic routine speech stays quiet
   * that long too, so the next obstacle description doesn't start right
   * away. Hazards and turns are still spoken.
   */
  stopAll(opts: { quietMs?: number } = {}): void {
    if (opts.quietMs) this.quietUntil = Date.now() + opts.quietMs;
    this.queue = [];
    const stopped = this.current;
    this.current = null;
    if (stopped) {
      this.engine.stop();
      stopped.onDone?.();
    }
  }

  /**
   * Leaving Guiding / Detect obstacles: drop every automatic sentence (obstacle
   * alerts, directions), queued or playing, so nothing from the camera is
   * still spoken after Stop. What the user asked for, and emergencies, stay.
   */
  cancelAutomatic(): void {
    this.queue = this.queue.filter((q) => !q.automatic || q.priority === "emergency");
    const cut = this.current;
    if (cut && cut.automatic && cut.priority !== "emergency") {
      this.current = null;
      this.engine.stop();
      cut.onDone?.();
      this.pump();
    }
  }

  /** Higher priority first; same priority in arrival order. */
  private enqueue(item: QueueItem): void {
    const at = this.queue.findIndex((q) => RANK[q.priority] > RANK[item.priority]);
    if (at === -1) this.queue.push(item);
    else this.queue.splice(at, 0, item);
  }

  private dropQueued(match: (q: QueueItem) => boolean): void {
    const dropped = this.queue.filter(match);
    this.queue = this.queue.filter((q) => !match(q));
    dropped.forEach((q) => later(q.onInterrupted));
  }

  /** Stop the sentence playing now if it matches; its own late engine callback is then ignored. */
  private cutCurrent(match: (c: QueueItem) => boolean): void {
    const cut = this.current;
    if (!cut || !match(cut)) return;
    this.current = null;
    this.engine.stop();
    cut.onDone?.();
    later(cut.onInterrupted);
  }

  private pump(): void {
    if (this.current || this.queue.length === 0) return;
    const item = this.queue.shift()!;

    if (item.maxAgeMs !== undefined && Date.now() - item.createdAt > item.maxAgeMs) {
      // Too late to say as it was: its owner may say a fresh version (a turn
      // reminder with the distance as it is now).
      later(item.onInterrupted);
      this.pump();
      return;
    }

    this.current = item;
    this.lastSpoken = item.text;
    this.recent.push({ text: item.text, at: Date.now() });
    this.listeners.forEach((l) => l(item.text));

    // Only the sentence still current may finish: a cut-off sentence's late
    // "stopped" callback must not end the one that replaced it (that let two
    // sentences play at once).
    const finish = () => {
      if (this.current !== item) return;
      this.current = null;
      item.onDone?.();
      this.pump();
    };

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
