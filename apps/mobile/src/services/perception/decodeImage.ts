import { AlphaType, ColorType, Skia } from "@shopify/react-native-skia";

// react-native-executorch takes raw pixels, not a file URI, so a still
// capture has to be decoded first. Skia decodes (applying the JPEG's EXIF
// orientation) and downscales; the model's own preprocessor then resizes to
// its input size. Ported from the perception spike, where it was measured
// on the Galaxy A35 at ~25 ms for a 640×480 capture.
const MAX_SIDE = 480;

export interface DecodedImage {
  readonly data: Uint8Array;
  readonly width: number;
  readonly height: number;
  readonly format: "rgba";
  readonly layout: "hwc";
}

/**
 * Decide from the *decoded* pixels, never the size the camera reports: on the
 * A35 the photo said 640×480 while the decoded pixels were already portrait
 * (spike report, docs/perception-research.md §3.8). The phone is held in
 * portrait, so landscape pixels mean the scene is sideways → rotate 90°.
 */
export function needsQuarterTurn(decodedW: number, decodedH: number): boolean {
  return decodedW > decodedH;
}

export interface DecodeOptions {
  /** Turn landscape pixels to portrait (the phone's own photos). The glasses camera's are already upright. Default true. */
  fixSideways?: boolean;
}

export async function decodeJpegToRgba(uri: string, { fixSideways = true }: DecodeOptions = {}): Promise<DecodedImage> {
  const encoded = await Skia.Data.fromURI(uri);
  const image = Skia.Image.MakeImageFromEncoded(encoded);
  if (!image) throw new Error("Could not decode the camera photo");

  const srcW = image.width();
  const srcH = image.height();
  const rotate = fixSideways && needsQuarterTurn(srcW, srcH);
  const scale = Math.min(1, MAX_SIDE / Math.max(srcW, srcH));
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));
  const outW = rotate ? height : width;
  const outH = rotate ? width : height;

  const surface = Skia.Surface.MakeOffscreen(outW, outH);
  if (!surface) throw new Error("Image surface unavailable");
  const canvas = surface.getCanvas();
  if (rotate) {
    // Skia applies later transforms to points first: p' = translate(rotate(p)).
    canvas.translate(outW, 0);
    canvas.rotate(90, 0, 0);
  }
  canvas.drawImageRect(image, Skia.XYWHRect(0, 0, srcW, srcH), Skia.XYWHRect(0, 0, width, height), Skia.Paint());
  surface.flush();

  const pixels = surface.makeImageSnapshot().readPixels(0, 0, {
    width: outW,
    height: outH,
    colorType: ColorType.RGBA_8888,
    alphaType: AlphaType.Unpremul,
  });
  if (!pixels) throw new Error("Could not read the photo's pixels");
  return {
    data: pixels instanceof Uint8Array ? pixels : new Uint8Array(pixels.buffer),
    width: outW,
    height: outH,
    format: "rgba",
    layout: "hwc",
  };
}
