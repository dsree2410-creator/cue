import { AlphaType, ColorType, ImageFormat, Skia } from "@shopify/react-native-skia";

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
  /** data: URI of exactly the pixels handed to the model, for on-screen inspection. */
  readonly previewUri: string;
}

/**
 * With `skipProcessing: true` the camera hands back the sensor's native
 * landscape frame and EXIF says "orientation 1" (no rotation), so nothing
 * upstream turns it upright when the phone is held in portrait. Round-1..3
 * results were measured on those sideways images. `rotateClockwise` turns
 * the frame 90° clockwise (verified against the on-screen thumbnail: the
 * unrotated frame is the live view rotated 90° counter-clockwise).
 */
export async function decodeJpegToRgba(uri: string, rotateClockwise = false): Promise<DecodedImage> {
  const encoded = await Skia.Data.fromURI(uri);
  const image = Skia.Image.MakeImageFromEncoded(encoded);
  if (!image) throw new Error("Skia could not decode the capture");

  const scale = Math.min(1, MAX_SIDE / Math.max(image.width(), image.height()));
  const width = Math.max(1, Math.round(image.width() * scale));
  const height = Math.max(1, Math.round(image.height() * scale));

  const outWidth = rotateClockwise ? height : width;
  const outHeight = rotateClockwise ? width : height;
  const surface = Skia.Surface.MakeOffscreen(outWidth, outHeight);
  if (!surface) throw new Error("Skia offscreen surface unavailable");
  const canvas = surface.getCanvas();
  if (rotateClockwise) {
    canvas.translate(outWidth, 0);
    canvas.rotate(90, 0, 0);
  }
  canvas.drawImageRect(
    image,
    Skia.XYWHRect(0, 0, image.width(), image.height()),
    Skia.XYWHRect(0, 0, width, height),
    Skia.Paint(),
  );
  surface.flush();

  const snapshot = surface.makeImageSnapshot();
  const previewUri = `data:image/jpeg;base64,${snapshot.encodeToBase64(ImageFormat.JPEG, 50)}`;
  const pixels = snapshot.readPixels(0, 0, {
    width: outWidth,
    height: outHeight,
    colorType: ColorType.RGBA_8888,
    alphaType: AlphaType.Unpremul,
  });
  if (!pixels) throw new Error("Skia readPixels returned null");

  return {
    data: pixels instanceof Uint8Array ? pixels : new Uint8Array(pixels.buffer),
    width: outWidth,
    height: outHeight,
    format: "rgba",
    layout: "hwc",
    previewUri,
  };
}
