// Keeps the phone's speech recognizer listening for voice commands (PS10)
// while Cue is open. Android's recognizer stops on its own (silence,
// errors, a phone call), so this restarts it — quickly after a normal end,
// with growing pauses after repeated errors so a broken recognizer can't
// spin.
//
// No React or native modules: the recognizer is passed in, so this is
// unit-tested with a fake.

import { COMMAND_HINTS, CommandGate, hearsStop, parseAlternatives, parseCommand, withoutEcho, type VoiceCommand } from "./voiceCommands.ts";

export interface RecognizerResult {
  isFinal: boolean;
  transcripts: string[];
}

/** The parts of expo-speech-recognition the loop uses. */
export interface Recognizer {
  /** onDevice: the phone's own recognizer; false: online (Google), used when on-device can't work. */
  start(options: { lang: string; hints: readonly string[]; onDevice: boolean }): void;
  abort(): void;
  onResult(cb: (r: RecognizerResult) => void): () => void;
  onEnd(cb: () => void): () => void;
  onError(cb: (code: string) => void): () => void;
}

export interface ListenLoopOptions {
  recognizer: Recognizer;
  onCommand: (command: VoiceCommand) => void;
  /** What Cue is saying right now (to ignore its own voice), or null when silent. */
  cueIsSaying: () => string | null;
  /** Everything Cue said in the last few seconds, for telling its own "stop" from the user's. */
  cueRecentlySaid?: () => string | null;
  /** Every result, for the developer log. */
  onHeard?: (transcripts: string[]) => void;
  /** Start with the phone's on-device recognizer (default true). */
  onDevice?: boolean;
  /** When on-device recognition can't work (no recognizer, no language model), switch to online
   * recognition instead of going deaf (2026-11-23, user's choice). Default false. */
  allowOnline?: boolean;
  /** Told when listening switches from on-device to online. */
  onModeChange?: (onDevice: boolean) => void;
  /** Every step (start, end, error, mode), for the developer log. */
  onDebug?: (message: string) => void;
  now?: () => number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (t: unknown) => void;
}

/** Languages tried in order: Indian English first, then US English (more often installed on-device). */
export const COMMAND_LANGUAGES = ["en-IN", "en-US"] as const;
const QUICK_RESTART_MS = 250;
/** Kept short (PS11): a long pause after errors left Cue deaf to "stop" while it was speaking. */
const MAX_BACKOFF_MS = 5_000;
/** Errors that mean listening can't work until something changes (permission, no recognizer). */
const FATAL = new Set(["not-allowed", "service-not-allowed", "audio-capture"]);
/** Errors that mean the ON-DEVICE recognizer can't work here; online recognition may. */
const ON_DEVICE_UNUSABLE = new Set(["language-not-supported", "service-not-allowed"]);

export class ListenLoop {
  private wanted = false;
  private running = false;
  private failures = 0;
  private languageIndex = 0;
  private onDevice: boolean;
  private timer: unknown = null;
  private gate = new CommandGate();
  private unsubscribe: (() => void)[] = [];
  private readonly now: () => number;
  private readonly setTimer: (fn: () => void, ms: number) => unknown;
  private readonly clearTimer: (t: unknown) => void;
  /** Set when an error means listening cannot work; cleared by resume(). */
  stoppedFor: string | null = null;
  /** Step C: waiting for free speech (a place name) instead of a command. */
  private capture: { done: (text: string | null) => void; timer: unknown; interim: string | null } | null = null;

  constructor(private readonly opts: ListenLoopOptions) {
    this.onDevice = opts.onDevice ?? true;
    this.now = opts.now ?? Date.now;
    this.setTimer = opts.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearTimer = opts.clearTimer ?? ((t) => clearTimeout(t as ReturnType<typeof setTimeout>));
    const r = opts.recognizer;
    this.unsubscribe = [r.onResult((res) => this.handleResult(res)), r.onEnd(() => this.handleEnd()), r.onError((code) => this.handleError(code))];
  }

  get language(): string {
    return COMMAND_LANGUAGES[this.languageIndex]!;
  }

  /** Listening wanted and not stopped by an error. */
  get listening(): boolean {
    return this.wanted;
  }

  /** True while the phone's own recognizer is used; false once switched to online. */
  get usingOnDevice(): boolean {
    return this.onDevice;
  }

  /** Start (or keep) listening. */
  resume(): void {
    this.wanted = true;
    this.stoppedFor = null;
    this.start();
  }

  /**
   * Step C: the next thing the user says ("Apollo Pharmacy"), instead of a
   * command. Null if nothing is said within `timeoutMs`, if they say
   * "stop", or if Cue isn't listening at all (no microphone permission,
   * no on-device recognizer).
   */
  listenForText(timeoutMs: number): Promise<string | null> {
    this.endCapture(null);
    if (!this.wanted) return Promise.resolve(null);
    return new Promise((resolve) => {
      // Out of time: whatever was heard so far counts (see handleCapture).
      const timer = this.setTimer(() => this.endCapture(this.capture?.interim ?? null), timeoutMs);
      this.capture = { done: resolve, timer, interim: null };
    });
  }

  private endCapture(text: string | null): void {
    if (!this.capture) return;
    const { done, timer } = this.capture;
    this.capture = null;
    this.clearTimer(timer);
    done(text);
  }

  /** Stop listening (app in the background, a call, the screen gone). */
  pause(): void {
    this.endCapture(null);
    this.wanted = false;
    this.cancelTimer();
    if (this.running) {
      this.running = false;
      try {
        this.opts.recognizer.abort();
      } catch {
        // Already stopped.
      }
    }
  }

  dispose(): void {
    this.pause();
    this.unsubscribe.forEach((u) => u());
    this.unsubscribe = [];
  }

  private start(): void {
    if (!this.wanted || this.running) return;
    this.cancelTimer();
    try {
      this.opts.recognizer.start({ lang: this.language, hints: COMMAND_HINTS, onDevice: this.onDevice });
      this.running = true;
      this.opts.onDebug?.(`listening (${this.language}, ${this.onDevice ? "on-device" : "online"})`);
    } catch (err) {
      this.opts.onDebug?.(`could not start: ${err instanceof Error ? err.message : String(err)}`);
      this.failures += 1;
      this.scheduleRestart();
    }
  }

  private handleResult(res: RecognizerResult): void {
    this.failures = 0;
    this.opts.onHeard?.(res.transcripts);
    if (this.capture) {
      this.handleCapture(res);
      return;
    }
    // "Stop" acts the moment it is heard, even inside a longer sentence (PS11).
    // "Stop guiding" before the generous "stop" check, which would otherwise take it.
    if (parseAlternatives(res.transcripts) === "stopGuiding") {
      if (res.isFinal && this.gate.accept("stopGuiding", res.transcripts[0] ?? "", this.now(), null)) this.opts.onCommand("stopGuiding");
      return;
    }
    const recent = (this.opts.cueRecentlySaid ?? this.opts.cueIsSaying)();
    if (hearsStop(res.transcripts, recent)) {
      if (this.gate.accept("stop", "stop", this.now(), null)) this.opts.onCommand("stop");
      return;
    }
    const command = parseAlternatives(res.transcripts);
    if (!command) return;
    // The others wait for the finished phrase so "read text messages" is never "read text".
    if (!res.isFinal) return;
    if (!this.gate.accept(command, res.transcripts[0] ?? "", this.now(), this.opts.cueIsSaying())) return;
    this.opts.onCommand(command);
  }

  private handleCapture(res: RecognizerResult): void {
    // Cue's own prompt ("Say the place you want to go to") heard in front of the answer is taken off.
    const recent = (this.opts.cueRecentlySaid ?? this.opts.cueIsSaying)();
    const sayingNow = this.opts.cueIsSaying();
    const said = res.transcripts.map((t) => withoutEcho(t, recent, sayingNow));
    // 2026-11-23 (found on the phone): with continuous listening Android often
    // sends only in-progress results and then ends without a final one, so the
    // answer was thrown away ("didn't hear"). Keep the latest in-progress text;
    // it is used if the session ends or the wait runs out first.
    if (!res.isFinal) {
      const partial = said[0]?.trim();
      if (partial && this.capture && parseCommand(partial) !== "stop" && parseCommand(partial) !== "stopGuiding") this.capture.interim = partial;
      return;
    }
    if (said.some((t) => parseCommand(t) === "stopGuiding")) {
      this.endCapture(null);
      if (this.gate.accept("stopGuiding", "stop guiding", this.now(), null)) this.opts.onCommand("stopGuiding");
      return;
    }
    // Only "stop" on its own cancels: "bus stop" is a place.
    if (said.some((t) => parseCommand(t) === "stop")) {
      this.endCapture(null);
      if (this.gate.accept("stop", "stop", this.now(), null)) this.opts.onCommand("stop");
      return;
    }
    const text = said[0]?.trim();
    if (!text) return; // only Cue's own voice: keep waiting
    this.endCapture(text);
  }

  private handleEnd(): void {
    this.running = false;
    this.opts.onDebug?.("ended");
    // The session ended before a final result: what was heard so far is the answer.
    if (this.capture?.interim) this.endCapture(this.capture.interim);
    this.scheduleRestart();
  }

  private handleError(code: string): void {
    this.running = false;
    this.opts.onDebug?.(`error: ${code}`);
    if (code === "aborted") return;
    if (code === "language-not-supported" && this.languageIndex < COMMAND_LANGUAGES.length - 1) {
      this.languageIndex += 1;
      this.failures = 0;
      this.scheduleRestart();
      return;
    }
    // On-device recognition can't work on this phone (no recognizer or no English model):
    // switch to online recognition rather than going deaf.
    if (this.onDevice && this.opts.allowOnline && ON_DEVICE_UNUSABLE.has(code)) {
      this.onDevice = false;
      this.languageIndex = 0;
      this.failures = 0;
      this.opts.onModeChange?.(false);
      this.scheduleRestart();
      return;
    }
    if (FATAL.has(code) || code === "language-not-supported") {
      this.stoppedFor = code;
      this.wanted = false;
      this.cancelTimer();
      return;
    }
    // "no-speech" after silence is normal. An error while Cue is speaking is
    // usually the recognizer losing the audio to Cue's voice: restart quickly
    // so "stop" is still heard, without backing off.
    if (code !== "no-speech" && !this.opts.cueIsSaying()) this.failures += 1;
    this.scheduleRestart();
  }

  private scheduleRestart(): void {
    if (!this.wanted || this.timer) return;
    const delay = this.failures ? Math.min(MAX_BACKOFF_MS, 1000 * 2 ** (this.failures - 1)) : QUICK_RESTART_MS;
    this.timer = this.setTimer(() => {
      this.timer = null;
      this.start();
    }, delay);
  }

  private cancelTimer(): void {
    if (this.timer) {
      this.clearTimer(this.timer);
      this.timer = null;
    }
  }
}
