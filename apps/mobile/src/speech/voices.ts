import * as Speech from "expo-speech";

// Choosing a real Hindi voice (PS11). Asking Android for "hi-IN" alone isn't
// enough: if no Hindi voice is installed it falls back to the default
// (English) voice, which reads Devanagari as gibberish. So Cue looks for an
// installed Hindi voice, prefers one that works offline and the "enhanced"
// quality, and says so plainly when there is none.

export interface VoiceInfo {
  identifier: string;
  language: string;
  name?: string;
  quality?: string;
}

export interface VoiceChoice {
  language: string;
  voice: string;
}

/** Hindi is read a little slower than the default rate so every syllable is clear. */
export const HINDI_RATE = 0.85;

function isHindi(v: VoiceInfo): boolean {
  return /^hi(?:[-_]|$)/i.test(v.language);
}

export function pickHindiVoice(voices: readonly VoiceInfo[]): VoiceChoice | null {
  const hindi = voices.filter(isHindi);
  if (!hindi.length) return null;
  const rank = (v: VoiceInfo): number => {
    const id = `${v.identifier} ${v.name ?? ""}`.toLowerCase();
    let score = 0;
    if (id.includes("local")) score += 4; // installed on the phone: works offline, starts at once
    if (id.includes("network")) score -= 2; // needs internet; silent or late without it
    if ((v.quality ?? "").toLowerCase() === "enhanced") score += 2;
    if (/^hi[-_]in$/i.test(v.language)) score += 1;
    return score;
  };
  const best = [...hindi].sort((a, b) => rank(b) - rank(a))[0]!;
  return { language: best.language, voice: best.identifier };
}

let cached: VoiceChoice | null | undefined;

/** The best installed Hindi voice, or null. An empty voice list (TTS still starting) isn't cached. */
export async function hindiVoice(list: () => Promise<VoiceInfo[]> = Speech.getAvailableVoicesAsync): Promise<VoiceChoice | null> {
  if (cached !== undefined) return cached;
  let voices: VoiceInfo[] = [];
  try {
    voices = await list();
  } catch {
    return null;
  }
  const choice = pickHindiVoice(voices);
  if (voices.length) cached = choice;
  return choice;
}

/** Tests only. */
export function resetVoiceCache(): void {
  cached = undefined;
}
