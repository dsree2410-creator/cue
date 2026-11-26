// Text recognition (PS9, accuracy rework PS10): what ML Kit found in one
// photo → what Cue says, in the language it was written in.
//
// Pure: no React, no native modules, unit-tested off-device. The native
// call lives in src/features/reading/recognizeText.ts.
//
// Languages: English (ML Kit's Latin recognizer) and Hindi (its Devanagari
// recognizer). Telugu is NOT supported — ML Kit has no Telugu model
// (docs/decisions.md PS9). Cue must never pretend to have read it.
//
// The rules that keep each piece of text in its own language (PS10):
//  - Each recognizer is only trusted for its own script. The Latin model
//    turns Hindi into Latin-letter nonsense; the Devanagari model reads
//    English less well. So Hindi comes only from the Devanagari pass and
//    English only from the Latin pass, and a Latin block lying over Hindi
//    text is dropped as a misreading of it.
//  - Lines ML Kit itself scores as unsure are dropped, which is what a
//    misread unsupported script (e.g. Telugu) usually produces.
//  - Each line is spoken with the voice of its own language, never
//    translated or transliterated.

import { makesSense } from "./textSense.ts";

/** The parts of an ML Kit result this module needs (matches @react-native-ml-kit/text-recognition, patched for confidence). */
export interface OcrFrame {
  top: number;
  left: number;
  width: number;
  height: number;
}
export interface OcrLine {
  text: string;
  frame?: OcrFrame;
  /** ML Kit's own 0–1 confidence for the line; absent if the device's ML Kit doesn't report it. */
  confidence?: number;
  /** The line's words, with ML Kit's confidence for each (patched in, PS10). */
  elements?: { text: string; confidence?: number }[];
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

export interface ReadLine {
  text: string;
  language: ReadLanguage;
  /** ML Kit's confidence for the line, when reported: used to pick the better of two photos (PS13). */
  confidence?: number;
}

export interface Reading {
  /** Lines in reading order (top to bottom, left to right), each tagged with its language. Empty when nothing was found. */
  lines: ReadLine[];
}

/** Below this, ML Kit is guessing: drop the line rather than speak a guess. Starting value, tune on the phone (P9). */
export const MIN_LINE_CONFIDENCE = 0.5;
/** Hindi needs more certainty (PS11): a misread matra makes a word unrecognisable when spoken. */
export const MIN_HINDI_LINE_CONFIDENCE = 0.6;

/**
 * Reading only the main text (PS11): the text the user is pointing at is
 * the biggest text near the middle of the view — it is the nearest. Small
 * or off-to-the-side text (background posters, fine print, other signs) is
 * left out. Starting values; tune on the phone (P9).
 */
export const FOCUS = {
  /** Keep text at least this big compared with the main text. */
  minSizeOfMain: 0.6,
  /** Text whose middle is outside this central part of the view is background. */
  centralRegion: 0.8,
  /**
   * Text belongs with the main text only if it is this close to it — in
   * lines of the main text's size (PS13). The next lines of the same sign or
   * paragraph are; a second sign elsewhere in the view is not.
   */
  maxGapLines: 1.5,
} as const;
/** A Latin block overlapping Hindi text by this much of its own area is a misreading of that Hindi. */
const OVERLAP_IS_SAME_TEXT = 0.3;
/** Blocks whose tops are within this fraction of the taller one's height count as the same row. */
const SAME_ROW = 0.5;

const DEVANAGARI = /[ऀ-ॿ]/;
const LATIN_LETTER = /[A-Za-z]/;
/** A "line" with no letter or digit in any script is noise (a stray dash, a dot). */
const HAS_LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

export function hasDevanagari(text: string): boolean {
  return DEVANAGARI.test(text);
}

function tidy(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** Below this a single word is dropped from a line (PS12): one misread word spoils a spoken sentence. */
export const MIN_WORD_CONFIDENCE = 0.4;

/** Symbols a TTS voice reads aloud by name ("vertical bar", "asterisk") — never part of a sign's words. */
const SPOKEN_AS_NOISE = /[|¦_~^<>{}[\]\\*#=•·●▪■□►◄→←↑↓]/g;
/** A Devanagari vowel sign, virama or nukta with no letter before it: an OCR fragment. */
const LONE_MARKS = /^[\u0900-\u0903\u093A-\u094F\u0951-\u0957\u0962\u0963\u200C\u200D]+$/;

/**
 * Make a recognized line speakable (PS12). For Hindi:
 *  - Unicode NFC, so a voice sees each letter+mark as one character;
 *  - the danda "।" that OCR reads as "|", "I" or "l" after Hindi
 *    words is put back (a voice says "I" or "vertical bar" otherwise);
 *  - lone vowel signs and stray single Latin letters are dropped.
 * For every language, symbols a voice reads out by name are removed.
 */
export function cleanLine(text: string, language: ReadLanguage): string {
  let t = text.normalize("NFC");
  if (language === "hindi") {
    t = t.replace(/([\u0900-\u097F])\s*[|¦]/g, "$1।");
    t = t
      .split(/\s+/)
      .filter((w) => w && !LONE_MARKS.test(w))
      .map((w, i, all) => {
        const nextToHindi = DEVANAGARI.test(all[i - 1] ?? "") || DEVANAGARI.test(all[i + 1] ?? "");
        if (/^[|Il]$/.test(w) && DEVANAGARI.test(all[i - 1] ?? "")) return "।";
        if (/^[A-Za-z]$/.test(w) && nextToHindi) return "";
        return w;
      })
      .filter(Boolean)
      .join(" ")
      .replace(/\s+।/g, "।");
  }
  return tidy(t.replace(SPOKEN_AS_NOISE, " "));
}

/** The line's text without words ML Kit was unsure of (when it reports per-word confidence). */
function confidentText(line: OcrLine): string {
  const els = line.elements;
  if (!els?.length || els.every((e) => e.confidence === undefined)) return line.text;
  return els
    .filter((e) => e.confidence === undefined || e.confidence >= MIN_WORD_CONFIDENCE)
    .map((e) => e.text)
    .join(" ");
}

function area(f: OcrFrame): number {
  return Math.max(0, f.width) * Math.max(0, f.height);
}

/** How much of `a` lies inside `b`, as a fraction of `a`'s area. */
function overlapFraction(a: OcrFrame, b: OcrFrame): number {
  const w = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
  const h = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / Math.max(1, area(a));
}

function confident(line: OcrLine, language: ReadLanguage): boolean {
  const min = language === "hindi" ? MIN_HINDI_LINE_CONFIDENCE : MIN_LINE_CONFIDENCE;
  return line.confidence === undefined || line.confidence >= min;
}

function blockLines(block: OcrBlock): OcrLine[] {
  return block.lines.length ? block.lines : [{ text: block.text, frame: block.frame }];
}

interface Placed {
  frame?: OcrFrame;
  lines: ReadLine[];
  /** Typical height of one line of this block's text, in pixels: how big (how near) the text is. */
  textSize: number;
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)]!;
}

function textSizeOf(block: OcrBlock): number {
  const heights = block.lines.map((l) => l.frame?.height ?? 0).filter((h) => h > 0);
  if (heights.length) return median(heights);
  const h = block.frame?.height ?? 0;
  return h / Math.max(1, block.lines.length);
}

function compare(a: Placed, b: Placed): number {
  const fa = a.frame;
  const fb = b.frame;
  if (!fa || !fb) return 0;
  const tolerance = Math.max(fa.height, fb.height) * SAME_ROW;
  if (Math.abs(fa.top - fb.top) > tolerance) return fa.top - fb.top;
  return fa.left - fb.left;
}

/** Lines in reading order, trimmed, without noise or unsure lines, all tagged with one language. */
export function readingOrder(result: OcrResult, language: ReadLanguage = "english"): ReadLine[] {
  return toPlaced(result.blocks, language)
    .sort(compare)
    .flatMap((p) => p.lines);
}

function toPlaced(blocks: OcrBlock[], language: ReadLanguage): Placed[] {
  return blocks.map((block) => ({
    frame: block.frame,
    textSize: textSizeOf(block),
    lines: blockLines(block)
      .filter((l) => confident(l, language))
      .map((l) => ({ text: cleanLine(confidentText(l), language), confidence: l.confidence }))
      .filter((l) => l.text && HAS_LETTER_OR_DIGIT.test(l.text))
      // Only text that reads as real words (PS14): fragments of distant or blurred text are dropped.
      .filter((l) => makesSense(l.text, language))
      .map(({ text, confidence }) => (confidence === undefined ? { text, language } : { text, language, confidence })),
  }));
}

/**
 * ML Kit reads one script per pass, so Cue runs both the Latin (English) and
 * Devanagari (Hindi) recognizers on the same photo and merges them block by
 * block (PS10):
 *  - Hindi blocks come from the Devanagari pass (any block with Devanagari
 *    in it).
 *  - English blocks come from the Latin pass, except where they lie over a
 *    Hindi block — there the Latin model was misreading the Hindi.
 *  - The Devanagari pass's Latin-only blocks are ignored when the Latin pass
 *    ran: the Latin model reads English better. If the Latin pass failed,
 *    they are used rather than reading nothing.
 */
export interface PhotoSize {
  width: number;
  height: number;
}

/**
 * Keep only the main text (PS11). With the photo's size known, text whose
 * middle lies outside the central part of the view is dropped first. Then
 * the main block is the biggest text, favouring text nearer the centre, and
 * only text at least FOCUS.minSizeOfMain of its size is kept. A page of
 * evenly sized print is kept whole; a sign's big words are kept and the
 * small print and background text around them are not.
 */
export function focusOnMainText(placed: Placed[], photo: PhotoSize | null, centralRegion: number = FOCUS.centralRegion): Placed[] {
  let candidates = placed.filter((p) => p.lines.length);
  if (candidates.length <= 1) return candidates;

  const centre = photo ? { x: photo.width / 2, y: photo.height / 2 } : null;
  if (photo && centre && centralRegion < 1) {
    const halfW = (photo.width * centralRegion) / 2;
    const halfH = (photo.height * centralRegion) / 2;
    const central = candidates.filter((p) => {
      const f = p.frame;
      if (!f) return true;
      const cx = f.left + f.width / 2;
      const cy = f.top + f.height / 2;
      return Math.abs(cx - centre.x) <= halfW && Math.abs(cy - centre.y) <= halfH;
    });
    // If everything is off-centre, the user is still pointing at something: keep it all.
    if (central.length) candidates = central;
  }

  const score = (p: Placed): number => {
    if (!centre || !photo || !p.frame) return p.textSize;
    const dx = (p.frame.left + p.frame.width / 2 - centre.x) / photo.width;
    const dy = (p.frame.top + p.frame.height / 2 - centre.y) / photo.height;
    // Up to half the weight lost at the edge of the view.
    return p.textSize * (1 - Math.min(0.5, Math.hypot(dx, dy)));
  };
  const main = candidates.reduce((best, p) => (score(p) > score(best) ? p : best));
  const sized = candidates.filter((p) => p.textSize >= main.textSize * FOCUS.minSizeOfMain);

  // One piece of text (PS13): grow outwards from the main text, taking only
  // text that touches what is already taken.
  const reach = Math.max(1, main.textSize * FOCUS.maxGapLines);
  const near = (a: OcrFrame, b: OcrFrame): boolean => {
    const dx = Math.max(0, Math.max(a.left, b.left) - Math.min(a.left + a.width, b.left + b.width));
    const dy = Math.max(0, Math.max(a.top, b.top) - Math.min(a.top + a.height, b.top + b.height));
    return dy <= reach && dx <= reach * 2;
  };
  const taken = new Set<Placed>([main]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const p of sized) {
      if (taken.has(p)) continue;
      const f = p.frame;
      if (!f || [...taken].some((t) => t.frame && near(t.frame, f))) {
        taken.add(p);
        grew = true;
      }
    }
  }
  return sized.filter((p) => taken.has(p));
}

/** How much trustworthy text a reading holds: compares two photos of the same thing (PS13). */
export function readingScore(reading: Reading): number {
  return reading.lines.reduce((sum, l) => sum + (l.confidence ?? 0.7) * l.text.replace(/\s/g, "").length, 0);
}

/** The photo's size, if ML Kit's coordinates are in the same orientation; else null (no centre filtering). */
export function photoSizeFor(results: (OcrResult | null)[], decoded: PhotoSize | null): PhotoSize | null {
  if (!decoded) return null;
  let maxRight = 0;
  let maxBottom = 0;
  for (const r of results) {
    for (const b of r?.blocks ?? []) {
      if (!b.frame) continue;
      maxRight = Math.max(maxRight, b.frame.left + b.frame.width);
      maxBottom = Math.max(maxBottom, b.frame.top + b.frame.height);
    }
  }
  const fits = (s: PhotoSize) => maxRight <= s.width * 1.02 && maxBottom <= s.height * 1.02;
  if (fits(decoded)) return decoded;
  const turned = { width: decoded.height, height: decoded.width };
  return fits(turned) ? turned : null;
}

export interface ChooseOptions {
  /** The photo was already cut down to the guide box (PS13): no further centre filtering. */
  cropped?: boolean;
}

export function chooseReading(latin: OcrResult | null, devanagari: OcrResult | null, photo: PhotoSize | null = null, opts: ChooseOptions = {}): Reading {
  const hindiBlocks = (devanagari?.blocks ?? []).filter((b) => hasDevanagari(b.text));
  const hindi = toPlaced(hindiBlocks, "hindi");
  const hindiFrames = hindiBlocks.map((b) => b.frame).filter((f): f is OcrFrame => Boolean(f));

  const englishSource = latin ? latin.blocks : (devanagari?.blocks ?? []).filter((b) => !hasDevanagari(b.text));
  const englishBlocks = englishSource.filter((b) => {
    if (!LATIN_LETTER.test(b.text) && !/\d/.test(b.text)) return false;
    const f = b.frame;
    return !f || !hindiFrames.some((h) => overlapFraction(f, h) >= OVERLAP_IS_SAME_TEXT);
  });
  const english = toPlaced(englishBlocks, "english");

  const lines = focusOnMainText([...hindi, ...english], photo, opts.cropped ? 1 : FOCUS.centralRegion)
    .sort(compare)
    .flatMap((p) => p.lines);
  return { lines };
}

/** The TTS voice for a language: Hindi needs a Hindi voice; English uses the app's preferred English voice. */
export function voiceFor(language: ReadLanguage): string | undefined {
  return language === "hindi" ? "hi-IN" : undefined;
}

export interface SpokenSegment {
  text: string;
  language: ReadLanguage;
}

/**
 * What to say, as a few utterances: consecutive English lines
 * are joined (with a pause between lines) so each is spoken by one voice in
 * its own language. Mixed text alternates voices; nothing is translated.
 */
export function toSpokenSegments(reading: Reading): SpokenSegment[] {
  const segments: SpokenSegment[] = [];
  for (const line of reading.lines) {
    const sentence = /[.!?।]$/.test(line.text) ? line.text : `${line.text}${line.language === "hindi" ? "।" : "."}`;
    const last = segments[segments.length - 1];
    // Hindi is spoken one line at a time (PS11): a clear pause between lines
    // keeps the slower Hindi voice easy to follow.
    if (last && last.language === line.language && line.language === "english") last.text = `${last.text} ${sentence}`;
    else segments.push({ text: sentence, language: line.language });
  }
  return segments;
}

/** All the text as one string, for the screen and the log. */
export function readingText(reading: Reading): string {
  return reading.lines.map((l) => l.text).join(" / ");
}

/**
 * Where a close-up of the middle of the photo sits in it (PS14): distant
 * text is tiny, so the centre is also read enlarged and the two readings
 * are merged. `scale` is close-up pixels per photo pixel.
 */
export interface CloseUpPlacement {
  left: number;
  top: number;
  scale: number;
  /** The close-up's own size in its pixels. */
  width: number;
  height: number;
}

function moveFrame(f: OcrFrame, at: CloseUpPlacement): OcrFrame {
  return { left: at.left + f.left / at.scale, top: at.top + f.top / at.scale, width: f.width / at.scale, height: f.height / at.scale };
}

/** Text the close-up cut off at its edge is part of something bigger: the full view reads it whole. */
function cutByEdge(f: OcrFrame, at: CloseUpPlacement): boolean {
  const m = 0.02 * Math.max(at.width, at.height);
  return f.left <= m || f.top <= m || f.left + f.width >= at.width - m || f.top + f.height >= at.height - m;
}

/**
 * Merge a close-up's reading into the full view's (PS14). Close-up text
 * wholly inside the close-up replaces whatever the full view read in the
 * same place (it saw it twice as big); everything else in the full view
 * stays.
 */
export function mergeCloseUp(full: OcrResult | null, closeUp: OcrResult | null, at: CloseUpPlacement): OcrResult | null {
  if (!closeUp) return full;
  const moved: OcrBlock[] = closeUp.blocks
    .filter((b) => b.frame && !cutByEdge(b.frame, at))
    .map((b) => ({
      ...b,
      frame: moveFrame(b.frame!, at),
      lines: b.lines.map((l) => (l.frame ? { ...l, frame: moveFrame(l.frame, at) } : l)),
    }));
  if (!full) return { text: moved.map((b) => b.text).join("\n"), blocks: moved };
  const kept = full.blocks.filter((b) => !b.frame || !moved.some((m) => overlapFraction(b.frame!, m.frame!) >= 0.4 || overlapFraction(m.frame!, b.frame!) >= 0.4));
  const blocks = [...kept, ...moved];
  return { text: blocks.map((b) => b.text).join("\n"), blocks };
}
