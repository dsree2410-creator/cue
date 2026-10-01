import { AlphaType, ColorType, Skia } from "@shopify/react-native-skia";

/**
 * react-native-executorch's current API takes raw pixels, not a file URI
 * (its URI-taking hook lives only in the deprecated `/legacy` entrypoint),
 * so a still-capture JPEG has to be decoded first. Skia does the decode and
 * the downscale; ExecuTorch's own preprocessor then resizes to the model's
 * input. Shrinking here keeps the pixel copy small — a full 12MP capture
 * would be ~48MB of RGBA per call.
 *
 * NOT RUN on a device. If decode throws or detections look like garbage,
 * that is a spike finding about the still-capture route, not a bug to hide.
 */
const MAX_SIDE = 480;

export interface DecodedImage {
  readonly data: Uint8Array;
  readonly width: number;
  readonly height: number;
  readonly format: "rgba";
  readonly layout: "hwc";
}

export async function decodeJpegToRgba(uri: string): Promise<DecodedImage> {
  const encoded = await Skia.Data.fromURI(uri);
  const image = Skia.Image.MakeImageFromEncoded(encoded);
  if (!image) throw new Error("Skia could not decode the capture");

  const scale = Math.min(1, MAX_SIDE / Math.max(image.width(), image.height()));
  const width = Math.max(1, Math.round(image.width() * scale));
  const height = Math.max(1, Math.round(image.height() * scale));

  const surface = Skia.Surface.MakeOffscreen(width, height);
  if (!surface) throw new Error("Skia offscreen surface unavailable");
  surface.getCanvas().drawImageRect(
    image,
    Skia.XYWHRect(0, 0, image.width(), image.height()),
    Skia.XYWHRect(0, 0, width, height),
    Skia.Paint(),
  );
  surface.flush();

  const pixels = surface.makeImageSnapshot().readPixels(0, 0, {
    width,
    height,
    colorType: ColorType.RGBA_8888,
    alphaType: AlphaType.Unpremul,
  });
  if (!pixels) throw new Error("Skia readPixels returned null");

  return {
    data: pixels instanceof Uint8Array ? pixels : new Uint8Array(pixels.buffer),
    width,
    height,
    format: "rgba",
    layout: "hwc",
  };
}
