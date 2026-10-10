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
