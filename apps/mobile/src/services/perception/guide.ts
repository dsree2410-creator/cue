// The white guide box on the camera preview, and the part of the photo it
// covers (PS13). Only that part of the photo is read, so text outside the
// box is never seen.
//
// Pure: no React, no native modules, unit-tested off-device.

/** The guide box is inset this fraction of the preview on every side. */
export const GUIDE_INSET = 0.1;

export interface Size {
  width: number;
  height: number;
}

/** A region of the photo, in pixels. */
export interface Region {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Where the guide box falls in the photo. The preview shows the photo
 * scaled to cover the view, so a view with a different shape from the photo
 * shows only its middle; the guide box is inset within what is shown.
 * Without a view size, the box is taken as inset from the whole photo.
 */
export function guideRegion(photo: Size, view: Size | null, inset: number = GUIDE_INSET): Region {
  let shownW = photo.width;
  let shownH = photo.height;
  if (view && view.width > 0 && view.height > 0) {
    const scale = Math.max(view.width / photo.width, view.height / photo.height);
    shownW = Math.min(photo.width, view.width / scale);
    shownH = Math.min(photo.height, view.height / scale);
  }
  const width = Math.round(shownW * (1 - 2 * inset));
  const height = Math.round(shownH * (1 - 2 * inset));
  return {
    left: Math.round((photo.width - width) / 2),
    top: Math.round((photo.height - height) / 2),
    width,
    height,
  };
}
