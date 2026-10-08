import { NativeModules } from "react-native";
import TextRecognition, { TextRecognitionScript } from "@react-native-ml-kit/text-recognition";
import {
  chooseReading,
  mergeCloseUp,
  photoSizeFor,
  type CloseUpPlacement,
  type OcrResult,
  type PhotoSize,
  type Reading,
} from "@/services/perception/textReading.ts";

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
export async function recognizeText(
  photoUri: string,
  cropped: PhotoSize | null = null,
  closeUp: { uri: string; at: CloseUpPlacement } | null = null,
): Promise<Reading> {
  const both = (uri: string) =>
    Promise.all([
      TextRecognition.recognize(uri, TextRecognitionScript.LATIN).catch(() => null) as Promise<OcrResult | null>,
      TextRecognition.recognize(uri, TextRecognitionScript.DEVANAGARI).catch(() => null) as Promise<OcrResult | null>,
    ]);
  // PS14: the enlarged middle of the guide box is read too, so a distant sign
  // (a few pixels tall in the photo) is big enough for ML Kit. Its text is
  // moved back onto the main cut-out and replaces the blurry full-view reading.
  const [[latin, devanagari], near] = await Promise.all([both(photoUri), cropped && closeUp ? both(closeUp.uri) : Promise.resolve(null)]);
  const l = near && closeUp ? mergeCloseUp(latin, near[0], closeUp.at) : latin;
  const d = near && closeUp ? mergeCloseUp(devanagari, near[1], closeUp.at) : devanagari;
  if (!l && !d) throw new Error("Text recognition failed on this photo");
  // A crop to the guide box (PS13) has a known, upright size; otherwise the
  // photo's size comes from its header (PS11), checked against ML Kit's coordinates.
  if (cropped) return chooseReading(l!, d!, cropped, { cropped: true });
  const photo = photoSizeFor([l, d], await photoSize(photoUri));
  return chooseReading(l!, d!, photo);
}

/** The photo's upright width and height, from its header (Skia applies the EXIF rotation). Best effort. */
async function photoSize(photoUri: string): Promise<PhotoSize | null> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Skia } = require("@shopify/react-native-skia") as typeof import("@shopify/react-native-skia");
    const image = Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(photoUri));
    if (!image) return null;
    return { width: image.width(), height: image.height() };
  } catch {
    return null;
  }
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
