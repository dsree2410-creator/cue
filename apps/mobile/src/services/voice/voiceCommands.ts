// Voice commands (PS10): "Read text", "Stop", "Repeat", heard from any
// screen while Cue is open.
//
// Pure: no React, no native modules, unit-tested off-device. The listening
// itself lives in src/features/voice/VoiceCommandListener.tsx.
//
// The microphone also hears Cue's own voice (and anyone nearby), so a
// command only counts when the WHOLE utterance is the command — never a
// word inside a longer sentence ("the bus stop is ahead" is not "stop").

export type VoiceCommand = "readText" | "stop" | "repeat" | "stopGuiding";

const PHRASES: Record<VoiceCommand, readonly string[]> = {
  // 2026-11-23: ends Start guiding / Detect obstacles (plain "stop" only stops speech).
  stopGuiding: [
    "stop guiding",
    "stop guidance",
    "stop navigation",
    "stop navigating",
    "end navigation",
    "end guiding",
    "stop detecting",
    "stop detection",
    "stop obstacle detection",
  ],
  readText: ["read text", "read the text", "read this", "read this text", "text read"],
  stop: ["stop", "stop reading", "stop talking", "stop it"],
  repeat: ["repeat", "repeat that", "repeat text", "repeat the text", "say again", "say that again"],
};

/** Words people add around a command that don't change it. */
const FILLER = /^(?:(?:hey|ok|okay)\s+)?(?:cue|q|queue|kyu)?\s*(?:please\s+)?|\s+(?:please|now)$/g;

export function normalise(transcript: string): string {
  return transcript
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(FILLER, "")
    .trim();
}

/** The command an utterance is, or null. Only an exact (normalised) match counts. */
export function parseCommand(transcript: string): VoiceCommand | null {
  const said = normalise(transcript);
  if (!said) return null;
  for (const command of Object.keys(PHRASES) as VoiceCommand[]) {
    if (PHRASES[command].includes(said)) return command;
  }
  return null;
}

/** First command found among a recognizer's alternative transcripts. */
export function parseAlternatives(transcripts: readonly string[]): VoiceCommand | null {
  for (const t of transcripts) {
    const command = parseCommand(t);
    if (command) return command;
  }
  return null;
}

/**
 * "Stop" is heard more generously than the other commands (PS11). Without
 * earphones the microphone hears Cue reading at the same time as the user
 * says "stop", so the recognizer returns one long sentence ("…trains to
 * Central stop") that is never exactly "stop". Stopping speech is harmless,
 * so "stop" (or "ruko", or "quiet") counts anywhere in what was heard —
 * unless Cue itself has just said that word (reading a STOP sign aloud):
 * then it counts only if it was heard more times than Cue said it.
 */
const STOP_WORDS = ["stop", "ruko", "quiet"] as const;

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function stopCount(text: string): number {
  return words(text).filter((w) => (STOP_WORDS as readonly string[]).includes(w)).length;
}

export function hearsStop(transcripts: readonly string[], cueRecentlySaid: string | null): boolean {
  const cueSaid = cueRecentlySaid ? stopCount(cueRecentlySaid) : 0;
  return transcripts.some((t) => stopCount(t) > cueSaid);
}

/** Words the recognizer is told to expect, which improves accuracy on short commands. */
export const COMMAND_HINTS: readonly string[] = ["read text", "stop", "stop reading", "repeat", "stop guiding", "stop navigation"];

export interface GateOptions {
  /** The same command heard again within this long is one command (interim + final results). */
  repeatWindowMs?: number;
}

/**
 * Decides whether a heard command should run:
 *  - the same command twice within a moment is one command;
 *  - a command whose words are inside what Cue is saying right now is
 *    probably Cue hearing itself (a sign that says "STOP" being read out),
 *    so it is ignored.
 */
export class CommandGate {
  private last: { command: VoiceCommand; at: number } | null = null;
  private readonly repeatWindowMs: number;

  constructor(opts: GateOptions = {}) {
    this.repeatWindowMs = opts.repeatWindowMs ?? 1500;
  }

  accept(command: VoiceCommand, transcript: string, now: number, cueIsSaying: string | null): boolean {
    if (this.last && this.last.command === command && now - this.last.at < this.repeatWindowMs) return false;
    if (cueIsSaying) {
      const said = normalise(transcript);
      const speaking = normalise(cueIsSaying);
      if (said && ` ${speaking} `.includes(` ${said} `)) return false;
    }
    this.last = { command, at: now };
    return true;
  }
}

/**
 * Step C: what the user said, without Cue's own words in front of it. The
 * recognizer is already listening while Cue says "Say the place you want to
 * go to", so it can return "say the place you want to go to bus stop". The
 * longest run of words at the start that Cue just said (at least two words,
 * or the whole phrase) is taken off.
 *
 * 2026-11-23 (found on the phone): a short answer that is ALL words Cue just
 * said — "yes" after "Say yes, or tap it", "two" after "Say a number" — was
 * taken for Cue's own voice and dropped. A whole answer of one or two words
 * now counts as an echo only if Cue is saying it at this moment
 * (`cueSayingNow`); a longer whole match (Cue's prompt picked up) still does.
 */
export function withoutEcho(transcript: string, cueSaid: string | null, cueSayingNow: string | null = cueSaid): string {
  const heard = transcript.trim().split(/\s+/).filter(Boolean);
  if (!cueSaid || !heard.length) return heard.join(" ");
  const cue = ` ${normalise(cueSaid)} `;
  const now = cueSayingNow ? ` ${normalise(cueSayingNow)} ` : "";
  for (let n = heard.length; n >= 1; n--) {
    if (n < 2 && n < heard.length) break;
    const run = normalise(heard.slice(0, n).join(" "));
    if (!run || !cue.includes(` ${run} `)) continue;
    const wholeShortAnswer = n === heard.length && n <= 2;
    if (wholeShortAnswer && !now.includes(` ${run} `)) return heard.join(" ");
    return heard.slice(n).join(" ");
  }
  return heard.join(" ");
}
