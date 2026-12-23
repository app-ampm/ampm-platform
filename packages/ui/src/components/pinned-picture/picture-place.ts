/** Width and height, in pixels. */
export interface PictureSize {
  readonly width: number;
  readonly height: number;
}

/** A place in a picture: 0 to 1 across from its left edge, and down from its top. */
export interface PicturePlace {
  readonly x: number;
  readonly y: number;
}

/**
 * How large a whole picture is drawn in a frame: as large as fits, uncropped. A place in the picture is a share of
 * this, so a pin put on a phone stands on the same flower at a desk.
 *
 * @example
 * sizeInFrame({ width: 390, height: 300 }, { width: 1500, height: 1000 }); // { width: 390, height: 260 }
 */
export function sizeInFrame(frame: PictureSize, picture: PictureSize): PictureSize {
  const scale = Math.min(frame.width / picture.width, frame.height / picture.height);
  return { width: picture.width * scale, height: picture.height * scale };
}

const share = (at: number, whole: number): number =>
  whole > 0 ? Math.min(1, Math.max(0, at / whole)) : 0;

/** Where in the picture a press fell, from how far in it was. */
export const placeAt = (
  left: number,
  top: number,
  { width, height }: PictureSize,
): PicturePlace => ({
  x: share(left, width),
  y: share(top, height),
});

/** Beyond these a pin would leave the picture, so it stands to the left of its point, or under it. */
const LAST_ON_THE_RIGHT = 0.85;
const FIRST_ABOVE = 0.15;

/** The corner a pin points with, and the edges it is hung from. */
export interface PinCorner {
  readonly isLeftOf: boolean;
  readonly isUnder: boolean;
}

/** A pin points down and to the left, unless its place is too near the right edge or the top one for that. */
export const pinCorner = ({ x, y }: PicturePlace): PinCorner => ({
  isLeftOf: x > LAST_ON_THE_RIGHT,
  isUnder: y < FIRST_ABOVE,
});
