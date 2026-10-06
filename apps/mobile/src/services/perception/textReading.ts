// Text recognition (PS9): what ML Kit found in one photo → what Cue says.
//
// Pure: no React, no native modules, unit-tested off-device. The native
// call lives in src/features/reading/recognizeText.ts.
//
// Languages: English (ML Kit's Latin recognizer) and Hindi (its Devanagari
// recognizer). Telugu is NOT supported — ML Kit Text Recognition v2 has no
// Telugu model (docs/decisions.md PS9); Telugu text comes back as nothing or
// as garbage, so Cue must never pretend to have read it.

/** The parts of an ML Kit result this module needs (matches @react-native-ml-kit/text-recognition). */
export interface OcrFrame {
  top: number;
  left: number;
  width: number;
  height: number;
}
export interface OcrLine {
  text: string;
  frame?: OcrFrame;
}
export interface OcrBlock {
  text: string;
  frame?: OcrFrame;
  lines: OcrLine[];
}
export interface OcrResult {
  text: string;
  blocks: OcrBlock[];
}

export type ReadLanguage = "english" | "hindi";

export interface Reading {
  /** Lines in reading order: top to bottom, left to right. Empty when nothing was found. */
  lines: string[];
  /** Hindi when any Devanagari was found (the speech voice must be Hindi to say it). */
  language: ReadLanguage;
}

const DEVANAGARI = /[ऀ-ॿ]/;
/** A "line" with no letter or digit in any script is noise (a stray dash, a dot). */
const HAS_LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

export function hasDevanagari(text: string): boolean {
  return DEVANAGARI.test(text);
}

/**
 * Blocks whose tops are within this fraction of the taller one's height
 * count as the same row (read left to right); otherwise higher first.
 */
const SAME_ROW = 0.5;

function compareBlocks(a: OcrBlock, b: OcrBlock): number {
  const fa = a.frame;
  const fb = b.frame;
  if (!fa || !fb) return 0;
  const tolerance = Math.max(fa.height, fb.height) * SAME_ROW;
  if (Math.abs(fa.top - fb.top) > tolerance) return fa.top - fb.top;
  return fa.left - fb.left;
}

/** Lines in reading order, trimmed, without noise. */
export function readingOrder(result: OcrResult): string[] {
  const blocks = [...result.blocks].sort(compareBlocks);
  const lines: string[] = [];
  for (const block of blocks) {
    const blockLines = block.lines.length ? block.lines.map((l) => l.text) : [block.text];
    for (const raw of blockLines) {
      const line = raw.replace(/\s+/g, " ").trim();
      if (line && HAS_LETTER_OR_DIGIT.test(line)) lines.push(line);
    }
  }
  return lines;
}

function letterCount(lines: string[]): number {
  return lines.join("").replace(/[^\p{L}\p{N}]/gu, "").length;
}

/**
 * ML Kit runs one script per pass, so Cue runs both the Latin (English) and
 * Devanagari (Hindi) recognizers on the same photo. The Devanagari model
 * also reads Latin letters, so: if it found any Hindi, its result is used
 * (it holds the Hindi and any English beside it); otherwise the Latin
 * model's, which is the better English reader.
 */
export function chooseReading(latin: OcrResult | null, devanagari: OcrResult | null): Reading {
  const hindiLines = devanagari ? readingOrder(devanagari) : [];
  if (hindiLines.some(hasDevanagari)) return { lines: hindiLines, language: "hindi" };
  const englishLines = latin ? readingOrder(latin) : [];
  // Fall back to the Devanagari model's Latin reading if the Latin pass failed.
  if (!englishLines.length && letterCount(hindiLines) > 0) return { lines: hindiLines, language: "english" };
  return { lines: englishLines, language: "english" };
}

/** The TTS voice for a reading: Hindi text needs a Hindi voice; English uses the app's default. */
export function speechLanguageFor(reading: Reading): string | undefined {
  return reading.language === "hindi" ? "hi-IN" : undefined;
}

/**
 * Very long text (a whole page) is read in full, but a sentence this long
 * would be one unbroken utterance. Lines are joined with ". " so TTS pauses
 * between them, the way a person reading a sign aloud would.
 */
export function toSpokenText(reading: Reading): string {
  return reading.lines.map((l) => (/[.!?।]$/.test(l) ? l : `${l}.`)).join(" ");
}
