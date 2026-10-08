import { File, Paths } from "expo-file-system";
import { guideRegion, type Size } from "@/services/perception/guide.ts";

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
}

let counter = 0;

/** The guide-box part of a photo, or null if it couldn't be cut (the caller then reads the whole photo). */
export async function cropToGuide(photoUri: string, view: Size | null): Promise<Cropped | null> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Skia, ImageFormat } = require("@shopify/react-native-skia") as typeof import("@shopify/react-native-skia");
    const image = Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(photoUri));
    if (!image) return null;
    const region = guideRegion({ width: image.width(), height: image.height() }, view);
    const scale = Math.min(1, MAX_SIDE / Math.max(region.width, region.height));
    const width = Math.max(1, Math.round(region.width * scale));
    const height = Math.max(1, Math.round(region.height * scale));

    const surface = Skia.Surface.MakeOffscreen(width, height);
    if (!surface) return null;
    surface
      .getCanvas()
      .drawImageRect(image, Skia.XYWHRect(region.left, region.top, region.width, region.height), Skia.XYWHRect(0, 0, width, height), Skia.Paint());
    surface.flush();
    const bytes = surface.makeImageSnapshot().encodeToBytes(ImageFormat.JPEG, JPEG_QUALITY);
    if (!bytes?.length) return null;

    counter += 1;
    const file = new File(Paths.cache, `cue-read-${Date.now()}-${counter}.jpg`);
    file.write(bytes);
    return { uri: file.uri, size: { width, height } };
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn("[cue] Couldn't crop to the guide box; reading the whole photo.", err instanceof Error ? err.message : String(err));
    return null;
  }
}
