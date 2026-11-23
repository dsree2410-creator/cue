// Step C: "Say a destination" borrows the always-on voice listener
// (VoiceCommandListener) to hear one place name. The listener registers
// itself here; where it can't run (Expo Go, no on-device recognizer, no
// microphone permission) there is nothing to dictate with and the screen
// says so.

type Dictate = (timeoutMs: number) => Promise<string | null>;

let current: Dictate | null = null;

export function setDictation(dictate: Dictate | null): void {
  current = dictate;
}

/** The next thing the user says, or null (nothing heard, "stop", or no voice input on this phone). */
export function dictate(timeoutMs = 8000): Promise<string | null> {
  return current ? current(timeoutMs) : Promise.resolve(null);
}

export function canDictate(): boolean {
  return current !== null;
}

// "Stop" heard by the voice listener, for screens that move on when the
// user cuts Cue short (step C: skip the list of results, then choose).
const stopListeners = new Set<() => void>();

export function onStopCommand(listener: () => void): () => void {
  stopListeners.add(listener);
  return () => stopListeners.delete(listener);
}

export function notifyStopCommand(): void {
  [...stopListeners].forEach((l) => l());
}

// "Stop guiding" (2026-11-23): ends Start guiding / Detect obstacles from any screen.
const stopGuidingListeners = new Set<() => void>();

export function onStopGuidingCommand(listener: () => void): () => void {
  stopGuidingListeners.add(listener);
  return () => stopGuidingListeners.delete(listener);
}

export function notifyStopGuidingCommand(): void {
  [...stopGuidingListeners].forEach((l) => l());
}

/** Why voice input isn't working right now, for screens to say instead of "didn't hear". */
export type VoiceProblem = "noMicrophone" | "unavailable" | null;
let problem: VoiceProblem = null;

export function setVoiceProblem(p: VoiceProblem): void {
  problem = p;
}

export function voiceProblem(): VoiceProblem {
  return problem;
}
