/**
 * The opening, as a function of time. A star rises, the line drops from it, the ring goes round once like a
 * clock, AM and PM slide out from either side of the line, and the two halves part like doors onto the app.
 * Everything here is a number worked out from the clock, so a test can check any moment and the drawing
 * code only places things.
 */
import { LOGO, RING, ringPart } from "./logo";

/** Points on screen for one unit of the logo: 282 wide, which fits the narrowest phone. */
export const OPENING_SCALE = 0.6;
/** How much larger the star is on the splash screen, where it is alone. */
export const SPLASH_STAR = 2.4;
/** The splash image's width in app.json. The opening starts on that exact picture. */
export const SPLASH_WIDTH = 100;

type Span = readonly [from: number, to: number];

/** When each part happens, in milliseconds. */
export interface Timeline {
  /** The star rises to its place on the line and settles to its size. */
  readonly star: Span;
  /** The line grows out of the star, up and down. */
  readonly line: Span;
  /** The ring goes round, clockwise from the top. */
  readonly ring: Span;
  /** AM and PM slide out from behind the line. */
  readonly letters: Span;
  /** The star glints once the logo is whole. */
  readonly glint: Span | null;
  /** The two halves part. */
  readonly open: Span;
}

/** The first opening of the day. */
export const FULL: Timeline = {
  star: [100, 660],
  line: [440, 880],
  ring: [640, 1360],
  letters: [820, 1440],
  glint: [1420, 1780],
  open: [1880, 2460],
};

/** Every opening after it. */
export const SHORT: Timeline = {
  star: [0, 200],
  line: [60, 260],
  ring: [120, 460],
  letters: [140, 460],
  glint: null,
  open: [500, 920],
};

/** How far along a span is, from 0 to 1. */
export function along(time: number, span: Span): number {
  "worklet";
  return Math.min(1, Math.max(0, (time - span[0]) / (span[1] - span[0])));
}

export function easeOut(p: number): number {
  "worklet";
  return 1 - Math.pow(1 - p, 3);
}

export function easeInOut(p: number): number {
  "worklet";
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
}

/** The star, in points from the middle of the screen: up to its place, a glint, then gone into the light. */
export function starAt(time: number, line: Timeline) {
  "worklet";
  const rise = easeInOut(along(time, line.star));
  const glint = line.glint ? Math.sin(along(time, line.glint) * Math.PI) : 0;
  const open = along(time, line.open);
  const leave = easeOut(along(open, [0, 0.55]));
  return {
    y: LOGO.star.y * OPENING_SCALE * rise,
    scale: (SPLASH_STAR + (1 - SPLASH_STAR) * rise) * (1 + 0.55 * glint) * (1 + 1.6 * leave),
    opacity: 1 - leave,
  };
}

/**
 * The line's two ends, in the logo's units. It grows from wherever the star is, and just before the halves
 * part it runs the whole height of the screen, so each door has a gold edge.
 */
export function lineAt(time: number, line: Timeline, height: number) {
  "worklet";
  const p = easeOut(along(time, line.line));
  const from = LOGO.star.y * easeInOut(along(time, line.star));
  const seam = easeInOut(along(time, [line.open[0] - 240, line.open[0] - 20]));
  const edge = height / 2 / OPENING_SCALE;
  const top = from + (LOGO.lineTop - from) * p;
  const bottom = from + (LOGO.lineBottom - from) * p;
  return {
    top: top + (-edge - top) * seam,
    bottom: bottom + (edge - bottom) * seam,
    opacity: p > 0 ? 1 : 0,
  };
}

/** One of the ring's four quarters, by the half of the logo and the piece of the ring it belongs to. */
export interface Quarter {
  readonly piece: "upper" | "lower";
  readonly from: number;
  readonly to: number;
  /** How far round the clock its start is, from the top, in degrees. */
  readonly after: number;
}

/** AM's half has the ring's left side and PM's its right. Each reaches a little past the line, to meet. */
export const QUARTERS = {
  am: [
    { piece: "lower", from: 89.4, to: RING.lower[1], after: 179.4 },
    { piece: "upper", from: RING.upper[0], to: 270.6, after: 291.8 },
  ],
  pm: [
    { piece: "upper", from: 269.4, to: RING.upper[1], after: 0 },
    { piece: "lower", from: RING.lower[0], to: 90.6, after: 114.4 },
  ],
} as const satisfies Record<"am" | "pm", readonly Quarter[]>;

/** How far a quarter of the ring has been drawn: the angle it reaches. Its own start while it waits. */
export function quarterAt(time: number, line: Timeline, quarter: Quarter): number {
  "worklet";
  const hand = 361 * easeInOut(along(time, line.ring));
  return Math.min(quarter.to, Math.max(quarter.from, quarter.from + hand - quarter.after));
}

/**
 * A quarter of the ring as it is drawn. One that hasn't started is invisible as well as empty: iOS cuts
 * the gold to the shape, and with no shape to cut to it would paint the whole door.
 */
export function quarterDrawn(time: number, line: Timeline, quarter: Quarter) {
  "worklet";
  const d = ringPart(quarter.piece, quarter.from, quarterAt(time, line, quarter));
  return { d, fillOpacity: d === "" ? 0 : 1 };
}

/** AM or PM: how far it still is behind the line, in points, and how much of it shows. */
export function lettersAt(time: number, line: Timeline) {
  "worklet";
  const p = along(time, line.letters);
  return { behind: (1 - easeOut(p)) * -LOGO.left * OPENING_SCALE, opacity: Math.min(1, p * 5) };
}

/** How far each door has slid towards its side, as a share of its width. */
export function doorAt(time: number, line: Timeline): number {
  "worklet";
  return easeInOut(along(time, line.open));
}
