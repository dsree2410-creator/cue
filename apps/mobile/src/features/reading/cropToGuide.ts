import { File, Paths } from "expo-file-system";
import { guideRegion, type Region, type Size } from "@/services/perception/guide.ts";
import type { CloseUpPlacement } from "@/services/perception/textReading.ts";

// PS13: read only what is inside the white guide box. The photo is cut down
// to that region before ML Kit sees it, so text outside the box can never
// be read — however its coordinates would have come out.
//
// Skia decodes the photo (applying its EXIF rotation, so the crop is
// upright) and writes the cut-out as a new JPEG in the cache. Skia is
// native: this file is only used inside a Cue build.

/** Longest side of the cut-out: keeps memory bounded; ML Kit needs no more for signs and pages. */
const MAX_SIDE = 2400;
const JPEG_QUALITY = 95;

export interface Cropped {
  uri: string;
  /** The cut-out's size: ML Kit's coordinates are relative to it. */
  size: Size;
  /**
   * PS14: the middle of the cut-out again, enlarged, so distant signs (tiny
   * in the photo) are big enough to read. Null if it couldn't be made.
   */
  closeUp: { uri: string; at: CloseUpPlacement } | null;
}

/** The close-up is the middle half (each way) of the guide area… */
const CLOSE_UP_SHARE = 0.5;
/** …drawn this many times bigger. */
const CLOSE_UP_ZOOM = 2;

let counter = 0;

/** The guide-box part of a photo (and a close-up of its middle), or null if it couldn't be cut (the caller then reads the whole photo). */
export async function cropToGuide(photoUri: string, view: Size | null): Promise<Cropped | null> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const skia = require("@shopify/react-native-skia") as typeof import("@shopify/react-native-skia");
    const image = skia.Skia.Image.MakeImageFromEncoded(await skia.Skia.Data.fromURI(photoUri));
    if (!image) return null;
    const region = guideRegion({ width: image.width(), height: image.height() }, view);
    const scale = Math.min(1, MAX_SIDE / Math.max(region.width, region.height));
    const main = cut(skia, image, region, scale);
    if (!main) return null;

    // The close-up: the middle of the guide area, in photo pixels, enlarged.
    const cw = Math.round(region.width * CLOSE_UP_SHARE);
    const ch = Math.round(region.height * CLOSE_UP_SHARE);
    const inPhoto: Region = { left: region.left + Math.round((region.width - cw) / 2), top: region.top + Math.round((region.height - ch) / 2), width: cw, height: ch };
    const zoom = Math.min(CLOSE_UP_ZOOM, MAX_SIDE / Math.max(cw, ch));
    const close = cut(skia, image, inPhoto, zoom);
    return {
      uri: main.uri,
      size: main.size,
      closeUp: close
        ? {
            uri: close.uri,
            // Close-up pixels per main-cut-out pixel, and where it sits in the main cut-out.
            at: {
              left: (inPhoto.left - region.left) * scale,
              top: (inPhoto.top - region.top) * scale,
              scale: zoom / scale,
              width: close.size.width,
              height: close.size.height,
            },
          }
        : null,
    };
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn("[cue] Couldn't crop to the guide box; reading the whole photo.", err instanceof Error ? err.message : String(err));
    return null;
  }
}

/** Draw `region` of `image` at `scale` into a new JPEG in the cache. */
function cut(
  skia: typeof import("@shopify/react-native-skia"),
  image: import("@shopify/react-native-skia").SkImage,
  region: Region,
  scale: number,
): { uri: string; size: Size } | null {
  const width = Math.max(1, Math.round(region.width * scale));
  const height = Math.max(1, Math.round(region.height * scale));
  const surface = skia.Skia.Surface.MakeOffscreen(width, height);
  if (!surface) return null;
  const paint = skia.Skia.Paint();
  paint.setAntiAlias(true);
  surface
    .getCanvas()
    .drawImageRect(image, skia.Skia.XYWHRect(region.left, region.top, region.width, region.height), skia.Skia.XYWHRect(0, 0, width, height), paint);
  surface.flush();
  const bytes = surface.makeImageSnapshot().encodeToBytes(skia.ImageFormat.JPEG, JPEG_QUALITY);
  if (!bytes?.length) return null;
  counter += 1;
  const file = new File(Paths.cache, `cue-read-${Date.now()}-${counter}.jpg`);
  file.write(bytes);
  return { uri: file.uri, size: { width, height } };
}
