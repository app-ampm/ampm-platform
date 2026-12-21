/**
 * Festival Night's two drawn shapes, as plain geometry with no framework: the cusped arch and the
 * marigold garland. Both return numbers and path data only, so the same functions serve
 * react-native-svg (`<Path d>`, `<ClipPath>`) and the website (`clip-path: path(…)`, inline SVG).
 *
 *   archPath(170, 184)               // a picture's arch
 *   archPath(34, 42, { cusps: 3 })   // a function's mark
 *   garland(7, 3, 354).flowers       // seven marigolds, three in colour
 */

type Point = readonly [number, number];

const round = (value: number) => Math.round(value * 100) / 100;

export interface ArchOptions {
  /** Cusps on each side of the point: 4 for pictures, 3 for marks under 50 wide. */
  readonly cusps?: number;
  /** How far down the curve reaches before the sides go straight. */
  readonly rise?: number;
}

/** The arch's outline for a box of this size, point at the top centre, flat along the bottom. */
export function archPath(width: number, height: number, options: ArchOptions = {}): string {
  const cusps = options.cusps ?? 4;
  const rise = options.rise ?? Math.min(height * 0.6, width * 0.66);
  const centre = width / 2;
  const left: Point[] = Array.from({ length: cusps + 1 }, (_, i) => {
    const k = i / cusps;
    const angle = (k * Math.PI) / 2;
    return [
      (width / 2) * (1 - Math.cos(angle)),
      rise - rise * (Math.sin(angle) * 0.7 + 0.3 * k ** 2.6),
    ];
  });
  left[cusps] = [centre, 0];
  const right = left.map(([x, y]): Point => [2 * centre - x, y]).reverse();

  // Each cusp bulges outwards; the two that meet at the point are nearly straight.
  const arc = ([ax, ay]: Point, [bx, by]: Point, atPoint: boolean) => {
    const radius = round(Math.hypot(ax - bx, ay - by) * (atPoint ? 1.5 : 0.56));
    return `A${radius} ${radius} 0 0 1 ${round(bx)} ${round(by)}`;
  };
  const side = (points: readonly Point[], pointAt: "start" | "end") =>
    points
      .slice(1)
      .map((point, i) =>
        arc(points[i] as Point, point, pointAt === "end" ? i === cusps - 1 : i === 0),
      )
      .join("");

  return [
    `M0 ${round(height)}L0 ${round(rise)}`,
    side(left, "end"),
    side(right, "start"),
    `L${round(width)} ${round(height)}Z`,
  ].join("");
}

export interface Garland {
  readonly height: number;
  /** The string the flowers hang on: gold, 2 wide, no fill. */
  readonly string: string;
  /** The top-left corner of each flower. */
  readonly flowers: readonly { readonly x: number; readonly y: number; readonly done: boolean }[];
}

/**
 * Progress you can count: one marigold for each step, the first `done` of them in colour. Give the
 * drawing the accessible name "3 of 7 done"; the flowers themselves are decorative.
 */
export function garland(
  steps: number,
  done: number,
  width: number,
  { sag = 16, size = 34 }: { readonly sag?: number; readonly size?: number } = {},
): Garland {
  const gap = steps > 1 ? (width - size) / (steps - 1) : 0;
  const drop = (i: number) => (steps > 1 ? sag * 4 * (i / (steps - 1)) * (1 - i / (steps - 1)) : 0);
  const half = size / 2;
  return {
    height: Math.ceil(size + sag + 2),
    string: `M${half} ${half}Q${width / 2} ${half + sag * 2} ${width - half} ${half}`,
    flowers: Array.from({ length: steps }, (_, i) => ({
      x: Math.round(i * gap),
      y: Math.round(drop(i)),
      done: i < done,
    })),
  };
}
