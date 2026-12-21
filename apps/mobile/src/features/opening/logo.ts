/**
 * AMPM's logo as geometry: the four letters, the ring behind them, and the line that parts AM from PM with
 * its star. Path data and numbers only, with no framework, so the icons, the website and the opening
 * animation all draw the same shapes.
 *
 * Units: the logo is 470 wide. The origin is the middle of the ring, on the line; y grows downwards.
 */

/** Where the logo's parts reach, for placing it: the letters are the widest, the ring the tallest. */
export const LOGO = {
  left: -236.5,
  right: 233.5,
  top: -168.7,
  bottom: 168.7,
  /** The line's width, and where it meets the ring. */
  line: 2.1,
  lineTop: -163,
  lineBottom: 160,
  star: { y: -83.6, reachX: 19.2, reachY: 21 },
} as const;

/** AM stands left of the line and PM right of it, so the two halves can part along it. */
export const AM = {
  a: "M-162.95 -61.1L-110.6 51.3C-105.5 62.3 -101 74 -88.9 74.8V76.4H-124.7L-173.4 -32.35L-199.1 23H-158.3L-159.9 26.6H-200.9L-208.4 43C-212 51 -214.5 56 -214.5 61.5C-214.5 69 -208.5 74.4 -195.1 74.8V76.4H-236.5V75.2C-227 73.4 -221.5 64.5 -216.1 53L-211.5 43Z",
  m: "M-142 -54.6H-108.9L-67.4 32L-28 -44C-24.8 -50.2 -21.5 -54.6 -14.5 -54.6H-6V76.3H-35.2V75.2C-28.5 74.5 -25.4 71 -25.4 62V-43.4L-76.3 55.2L-121 -36C-125.5 -45.5 -130.5 -52 -142 -53.2Z",
} as const;

export const PM = {
  p: "M9.85 -48.5C9.85 -52.5 12.5 -54.6 17 -54.6H47.5C76.5 -54.6 97.4 -39 97.4 -15C97.4 11.5 81 24.5 52.5 24.5H34.8V22.4H45.5C63.5 22.4 74.9 7 74.9 -15C74.9 -37 63.5 -52.4 40.5 -52.4H25.75V85C25.75 94 19.5 102 9.85 106.2Z",
  echo: "M105.7 -27.3H107.1C108 -21.5 108.4 -16 108.4 -10C108.4 34.4 77 70 34.8 76.9V74.6C76.5 67.5 106.1 33.1 106.1 -16C106.1 -20 105.9 -24 105.7 -27.3Z",
  m: "M85.3 -54.6H119.7L163.2 26.4L199.9 -50.6C201.1 -53.4 202.1 -54.6 204.5 -54.6H232.3V-53.4C224.5 -52.8 220.8 -50 220.8 -41.5V61C220.8 69 225 74.6 233.5 75.2V76.4H190.9V75.2C197 74.8 200.6 71.5 200.6 63V-46.8L153.1 55.2L107 -35C101.8 -45.2 96.5 -52 85.3 -53.2Z",
} as const;

/** The star: four points with hollow sides. */
export function star(scale = 1): string {
  "worklet";
  const { reachX, reachY } = LOGO.star;
  const x = reachX * scale;
  const y = reachY * scale;
  const waist = 5 * scale;
  return `M0 ${-y}Q${waist} ${-waist} ${x} 0Q${waist} ${waist} 0 ${y}Q${-waist} ${waist} ${-x} 0Q${-waist} ${-waist} 0 ${-y}Z`;
}

/**
 * The ring in its two pieces, by angle in degrees: 0 points right, 90 down, 180 left, 270 up. It is
 * thickest at the upper left and thins to a point behind the last M, so each edge is a curve of its own:
 * the distance from the middle as a polynomial of the angle.
 */
const UPPER = {
  middle: 280,
  outer: [168.648, -1.541, -14.473, -14.021, 6.246, 9.743],
  inner: [161.212, 0.098, -13.775, 0.004, 5.219, -1.628],
} as const;
const LOWER = {
  middle: 98,
  outer: [167.877, -10.809, -3.665, 16.076, 3.515, -13.172],
  inner: [157.213, -4.552, 7.73, -11.772, 4.944, 14.264],
} as const;

/** Where each piece starts and ends, clockwise. */
export const RING = {
  /** From the cut above the A, over the top, to the last M. */
  upper: [201.8, 363.4],
  /** From the point below the last M, along the bottom, to the A's crossbar. */
  lower: [24.4, 171.6],
} as const;

function reach(edge: readonly number[], x: number): number {
  "worklet";
  let sum = 0;
  for (let i = edge.length - 1; i >= 0; i -= 1) sum = sum * x + (edge[i] as number);
  return sum;
}

/** A place at a distance and an angle from the middle, as path data. */
function point(distance: number, angle: number): string {
  "worklet";
  const turn = (angle * Math.PI) / 180;
  return `${(distance * Math.cos(turn)).toFixed(2)} ${(distance * Math.sin(turn)).toFixed(2)}`;
}

const CUT = 2.6;

/** Part of the ring between two angles, both within one piece. Nothing when they meet. */
export function ringPart(piece: "upper" | "lower", from: number, to: number): string {
  "worklet";
  if (to - from < 0.05) return "";
  const shape = piece === "upper" ? UPPER : LOWER;
  // The ring stops level above the A, so its inside edge starts a little further round than its outside.
  const cut = piece === "upper" && from <= RING.upper[0] ? Math.min(CUT, to - from) : 0;
  const steps = Math.max(2, Math.ceil((to - from) / 3));
  let out = "";
  let back = "";
  for (let i = 0; i <= steps; i += 1) {
    const angle = from + ((to - from) * i) / steps;
    const outer = reach(shape.outer, (angle - shape.middle) / 90);
    out += `${i === 0 ? "M" : "L"}${point(outer, angle)}`;
    const inside = from + cut + ((to - from - cut) * i) / steps;
    const inner = Math.min(outer, reach(shape.inner, (inside - shape.middle) / 90));
    back = `L${point(inner, inside)}${back}`;
  }
  return `${out}${back}Z`;
}
