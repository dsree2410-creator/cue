import { AlphaType, ColorType, ImageFormat, PaintStyle, Skia, type SkImage } from "@shopify/react-native-skia";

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
  /** Size of the decoded JPEG before any rotation/scaling. */
  readonly srcW: number;
  readonly srcH: number;
  readonly rotation: 0 | 90 | 180 | 270;
  /** The exact upright image given to the model, for drawing boxes on afterwards. */
  readonly skImage: SkImage;
}

export interface BoxToDraw {
  xmin: number;
  ymin: number;
  xmax: number;
  ymax: number;
  color: string;
  width: number;
}

/** Thumbnail with detection boxes drawn on it, as a data: URI. */
export function annotate(image: SkImage, boxes: BoxToDraw[]): string {
  const surface = Skia.Surface.MakeOffscreen(image.width(), image.height());
  if (!surface) return "";
  const canvas = surface.getCanvas();
  canvas.drawImage(image, 0, 0);
  for (const b of boxes) {
    const paint = Skia.Paint();
    paint.setStyle(PaintStyle.Stroke);
    paint.setStrokeWidth(b.width);
    paint.setColor(Skia.Color(b.color));
    canvas.drawRect(Skia.XYWHRect(b.xmin, b.ymin, b.xmax - b.xmin, b.ymax - b.ymin), paint);
  }
  surface.flush();
  return `data:image/jpeg;base64,${surface.makeImageSnapshot().encodeToBase64(ImageFormat.JPEG, 60)}`;
}

export type RotationMode = "auto" | 0 | 90 | 180 | 270;

/**
 * Rotate the decoded pixels so the model sees the scene upright.
 *
 * Do NOT decide from the size the camera reports: on the Galaxy A35 the photo's
 * EXIF said 640x480 while the decoded pixels were portrait, so rotating on the
 * reported size turned an upright image sideways (report 2026-10-02: "model saw
 * 480x360"). "auto" therefore looks at the *decoded* pixels: landscape -> 90°
 * clockwise (the phone is held in portrait), portrait -> leave as is. The
 * explicit angles exist so the tester can make the thumbnail upright by eye.
 */
export function resolveRotation(mode: RotationMode, decodedW: number, decodedH: number): 0 | 90 | 180 | 270 {
  if (mode !== "auto") return mode;
  return decodedW > decodedH ? 90 : 0;
}

export async function decodeJpegToRgba(uri: string, mode: RotationMode = "auto"): Promise<DecodedImage> {
  const encoded = await Skia.Data.fromURI(uri);
  const image = Skia.Image.MakeImageFromEncoded(encoded);
  if (!image) throw new Error("Skia could not decode the capture");

  const srcW = image.width();
  const srcH = image.height();
  const rotation = resolveRotation(mode, srcW, srcH);
  const scale = Math.min(1, MAX_SIDE / Math.max(srcW, srcH));
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));

  const quarterTurn = rotation === 90 || rotation === 270;
  const outWidth = quarterTurn ? height : width;
  const outHeight = quarterTurn ? width : height;
  const surface = Skia.Surface.MakeOffscreen(outWidth, outHeight);
  if (!surface) throw new Error("Skia offscreen surface unavailable");
  const canvas = surface.getCanvas();
  // Skia applies later transforms to points first: p' = translate(rotate(p)).
  if (rotation === 90) {
    canvas.translate(outWidth, 0);
    canvas.rotate(90, 0, 0);
  } else if (rotation === 180) {
    canvas.translate(outWidth, outHeight);
    canvas.rotate(180, 0, 0);
  } else if (rotation === 270) {
    canvas.translate(0, outHeight);
    canvas.rotate(270, 0, 0);
  }
  canvas.drawImageRect(
    image,
    Skia.XYWHRect(0, 0, srcW, srcH),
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
    srcW,
    srcH,
    rotation,
    skImage: snapshot,
  };
}
