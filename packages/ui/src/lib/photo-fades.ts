/**
 * The fades that lie over a photograph, so that words on it stand on its dark end and never on leaves or faces
 * (docs/design/dusk.md §4). Plain data for the apps and the website: each stop is how far up the picture it is and how
 * dark it is there, both from 0 to 1.
 */
export type FadeStop = readonly [at: number, dark: number];

export const PHOTO_FADES = {
  /** A page at a desk: the title at the foot, the menu over the top. */
  page: [
    [0, 1],
    [0.26, 0.72],
    [0.62, 0.05],
    [1, 0.86],
  ],
  /** A page of the website at a desk: as `page`, and darker half way up, where a line and buttons stand beside the title. */
  opening: [
    [0, 1],
    [0.26, 0.78],
    [0.46, 0.56],
    [0.7, 0.05],
    [1, 0.86],
  ],
  /** The same on a phone, where the words reach half way up, and further on the home page of the website. */
  phone: [
    [0.04, 1],
    [0.34, 0.9],
    [0.58, 0.62],
    [0.8, 0.05],
    [1, 0.76],
  ],
  /** The hotel search on a phone: as `phone`, and dark as far down as the tabs over its top, which have no ground. */
  search: [
    [0.04, 1],
    [0.34, 0.9],
    [0.58, 0.62],
    [0.72, 0.05],
    [0.84, 0.74],
    [1, 0.8],
  ],
  /** A home: a title at the foot, and more of the picture. */
  home: [
    [0.02, 1],
    [0.4, 0.5],
    [0.66, 0.05],
    [1, 0.88],
  ],
  /** Runs out into the page under it, with a few words at its foot and controls over its top. */
  ground: [
    [0, 1],
    [0.28, 0.82],
    [0.58, 0.05],
    [1, 0.5],
  ],
  /** Runs out into the page under it, with no words on it. */
  foot: [
    [0, 1],
    [0.55, 0],
    [1, 0.5],
  ],
  /** Only the wordmark stands on it, at the top. */
  brand: [
    [0.66, 0],
    [0.88, 0.6],
    [1, 0.86],
  ],
  /** A strip across a phone that runs out into the page, with the wordmark on its top. */
  strip: [
    [0, 1],
    [0.44, 0.1],
    [0.74, 0.8],
    [1, 0.88],
  ],
  /** Fills a window: words at its foot, the wordmark at its top. */
  welcome: [
    [0, 0.86],
    [0.55, 0.05],
    [1, 0.45],
  ],
  /** Dark all over, where a title and pictures of the app stand on it (AsVerse). */
  veil: [
    [0, 1],
    [0.5, 0.78],
    [1, 0.7],
  ],
  /** A band across a page with a title and a button on it. */
  band: [
    [0, 1],
    [0.36, 0.78],
    [0.6, 0.42],
    [0.88, 0.05],
  ],
  /** A card's name and a line under it, on the picture's foot. */
  card: [
    [0, 0.92],
    [0.55, 0],
  ],
} as const satisfies Record<string, readonly FadeStop[]>;

export type PhotoFadeName = keyof typeof PHOTO_FADES;

/** Darker at the left too, where a title is long: a page or a home at a desk. */
export const SIDE_FADE: readonly FadeStop[] = [
  [0, 0.7],
  [0.5, 0],
];
