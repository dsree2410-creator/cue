// "Does this line make sense?" (PS14). A distant or blurred sign comes back
// from OCR with real words mixed with fragments that aren't words in any
// language ("lrnJ0", "qxz", a vowel sign on its own). Cue speaks only lines
// that read as real text; the fragments are dropped.
//
// No dictionary: checks are on the *shape* of words, which works for any
// sign and any name. Pure, unit-tested off-device.

/** A line is spoken if at least this share of its words look real. */
export const MIN_SENSIBLE_SHARE = 0.6;

/** Units and short forms without vowels that are common on signs and labels. */
const UNITS = new Set(["mg", "kg", "g", "gm", "ml", "l", "ltr", "cm", "mm", "km", "m", "hrs", "hr", "pm", "st", "rd", "nd", "th", "mrp", "pcs", "nos", "rs", "dr", "mr", "ms", "mrs", "pvt", "ltd"]);

const VOWELS = /[aeiouy]/i;
/** All-caps abbreviations are fine without vowels (ATM, GST, NH, PVR). */
const ABBREVIATION = /^[A-Z]{2,5}$/;
/** Numbers, times, prices, units, ordinals: 45, 10:30, ₹50, 5km, 3rd, 24x7, 9am. */
const NUMBERISH = /^[₹$€£#]?\d+(?:[.,:/-]\d+)*(?:[a-z]{1,3}|%)?(?:x\d+)?$/i;

/** Trim punctuation around a word — but not marks (\p{M}): a Devanagari vowel sign is part of the word. */
function strip(word: string): string {
  return word.replace(/^[^\p{L}\p{M}\p{N}₹$€£#]+|[^\p{L}\p{M}\p{N}%]+$/gu, "");
}

/** A Latin-script word that looks like a real word, name, abbreviation or number. */
export function plausibleEnglishWord(raw: string): boolean {
  const w = strip(raw);
  if (!w) return false;
  if (NUMBERISH.test(w)) return true;
  if (/\d/.test(w) && /[A-Za-z]/.test(w)) return /^\d+[A-Za-z]{1,3}$|^[A-Za-z]{1,3}\d+$/.test(w); // 2B, A12, 3rd
  if (!/^[A-Za-z'’&.-]+$/.test(w)) return false;
  // Short abbreviations with a full stop: Rd. St. Dr. Govt.
  if (/^[A-Z][a-z]{0,3}\.$/.test(raw.trim())) return true;
  const letters = w.replace(/[^A-Za-z]/g, "");
  if (UNITS.has(letters.toLowerCase())) return true;
  if (letters.length === 1) return /^[aAI]$/.test(letters); // "a", "I"; any other lone letter is noise
  if (ABBREVIATION.test(letters)) return true;
  // Case must be one of: lower, Capitalised, UPPER — not "tHe" or "lrnJ".
  if (!/^(?:[a-z]+|[A-Z][a-z]+|[A-Z]+)$/.test(letters)) return false;
  if (!VOWELS.test(letters)) return false;
  if (/([a-z])\1\1/i.test(letters)) return false; // "aaa", "lll"
  if (/[^aeiouy]{5,}/i.test(letters)) return false; // five consonants running
  return true;
}

// Devanagari character classes.
const D_CONSONANT = /[क-हक़-य़ॸ-ॿ]/;
const D_VOWEL = /[ऄ-औॠॡॲ-ॷ]/; // independent vowels
const D_SIGN = /[ा-ौॢॣ]/; // dependent vowel signs (matras)
const D_MODIFIER = /[ऀ-ः]/; // candrabindu, anusvara, visarga
const D_VIRAMA = "्";
const D_NUKTA = "़";
const D_DIGIT = /[०-९0-9]/;

/**
 * A Devanagari word that follows how Hindi is written: it starts with a
 * letter, every vowel sign and virama follows a consonant, no two vowel
 * signs in a row, and it doesn't end in a dangling virama.
 */
export function plausibleHindiWord(raw: string): boolean {
  const w = strip(raw).replace(/[।॥]/g, "");
  if (!w) return false;
  if ([...w].every((c) => D_DIGIT.test(c))) return true;
  let prev: "start" | "consonant" | "vowel" | "sign" | "virama" | "modifier" | "nukta" = "start";
  for (const c of w) {
    if (D_CONSONANT.test(c)) prev = "consonant";
    else if (D_VOWEL.test(c)) {
      if (prev === "virama") return false;
      prev = "vowel";
    } else if (c === D_NUKTA) {
      if (prev !== "consonant") return false;
      prev = "nukta";
    } else if (D_SIGN.test(c)) {
      if (prev !== "consonant" && prev !== "nukta") return false;
      prev = "sign";
    } else if (c === D_VIRAMA) {
      if (prev !== "consonant" && prev !== "nukta") return false;
      prev = "virama";
    } else if (D_MODIFIER.test(c)) {
      if (prev === "start" || prev === "virama" || prev === "modifier") return false;
      prev = "modifier";
    } else if (c === "‌" || c === "‍") {
      continue;
    } else {
      return false; // a non-Devanagari character inside a Hindi word
    }
  }
  return prev !== "virama" && prev !== "start";
}

/** Whether a recognized line reads as real text in its language. */
export function makesSense(line: string, language: "english" | "hindi"): boolean {
  const words = line.split(/\s+/).filter((w) => strip(w));
  if (!words.length) return false;
  const ok = (w: string) => (/[ऀ-ॿ]/.test(w) ? plausibleHindiWord(w) : plausibleEnglishWord(w));
  const good = words.filter(ok).length;
  // A line of only numbers is meaningful on a sign ("45", "3"), but only if short.
  if (words.every((w) => NUMBERISH.test(strip(w)) || [...strip(w)].every((c) => D_DIGIT.test(c)))) return line.replace(/\s/g, "").length <= 8;
  // At least one real word (not just numbers or abbreviations) for longer lines.
  if (language === "english" && words.length > 1 && !words.some((w) => plausibleEnglishWord(w) && /[a-z]/i.test(w) && !NUMBERISH.test(strip(w)))) return false;
  return good / words.length >= MIN_SENSIBLE_SHARE;
}
