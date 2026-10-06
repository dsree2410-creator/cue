import { NativeModules } from "react-native";
import TextRecognition, { TextRecognitionScript } from "@react-native-ml-kit/text-recognition";
import { chooseReading, type OcrResult, type Reading } from "@/services/perception/textReading.ts";


// The only file that calls ML Kit (PS9). Everything it decides is in
// services/perception/textReading.ts, which is unit-tested.
//
// ML Kit is a native module: it exists in a Cue development/release build,
// not in Expo Go or Jest. The screen checks textRecognitionAvailable() and
// says so plainly instead of showing made-up text.

export function textRecognitionAvailable(): boolean {
  return Boolean(NativeModules.TextRecognition);
}

/**
 * One photo, both recognizers: Latin (English) and Devanagari (Hindi). ML
 * Kit runs on the phone; the photo and the text never leave it. Throws only
 * if both recognizers fail.
 */
export async function recognizeText(photoUri: string): Promise<Reading> {
  const [latin, devanagari] = await Promise.all([
    TextRecognition.recognize(photoUri, TextRecognitionScript.LATIN).catch(() => null),
    TextRecognition.recognize(photoUri, TextRecognitionScript.DEVANAGARI).catch(() => null),
  ]);
  if (!latin && !devanagari) throw new Error("Text recognition failed on this photo");
  return chooseReading(latin as OcrResult | null, devanagari as OcrResult | null);
}

/**
 * After a photo with no text: was it simply too dark? Uses the same check
 * as Guiding's low-vision warning (PS6). Best effort — false if the photo
 * can't be decoded.
 */
export async function looksTooDark(photoUri: string): Promise<boolean> {
  try {
    // Skia is native too; loaded only when needed.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { decodeJpegToRgba } = require("@/services/perception/decodeImage.ts") as typeof import("@/services/perception/decodeImage.ts");
    const { assessVisibility } = await import("@/services/perception/visibility.ts");
    const image = await decodeJpegToRgba(photoUri);
    const { visibility } = assessVisibility(image.data, image.width, image.height);
    return visibility === "dark" || visibility === "blocked";
  } catch {
    return false;
  }
}
