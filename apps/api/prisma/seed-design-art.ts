/*
 * The pictures of the sample designs, drawn here so that they are nobody's work but AMPM's (GP-20, data.md): a stage,
 * the same seen close, a mood board and an invitation card. Each is an SVG the seed turns into a JPEG.
 */
const WIDTH = 1600;
const HEIGHT = 1200;

const NIGHT = "indigo";
const GOLD = "goldenrod";
const MARIGOLD = "darkorange";
const ROSE = "mediumvioletred";
const LEAF = "seagreen";
const CREAM = "oldlace";

const range = (count: number): number[] => Array.from({ length: count }, (_, index) => index);
const circle = (x: number, y: number, r: number, fill: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const rect = (x: number, y: number, w: number, h: number, fill: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;

const drawing = (...shapes: readonly string[]): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">${shapes.join("")}</svg>`;

/** A string of marigolds hanging from the top, `length` flowers long. */
const strand = (x: number, top: number, length: number, flower: number): string =>
  range(length)
    .map((n) => circle(x, top + n * flower * 1.7, flower, n % 3 === 2 ? GOLD : MARIGOLD))
    .join("");

const arch = (x: number, width: number, top: number, fill: string): string => {
  const right = x + width;
  const middle = x + width / 2;
  return `<path d="M${x} 960 V${top + 180} Q${x} ${top} ${middle} ${top} Q${right} ${top} ${right} ${top + 180} V960 Z" fill="${fill}"/>`;
};

/** The sangeet's stage: three arches, a swing in the middle one, and marigolds over all of it. */
export const stage = drawing(
  rect(0, 0, WIDTH, HEIGHT, NIGHT),
  ...[150, 1080].map((x) => arch(x, 370, 330, ROSE)),
  arch(540, 520, 210, CREAM),
  ...[640, 960].map((x) => rect(x - 4, 380, 8, 330, GOLD)),
  rect(610, 700, 380, 46, ROSE),
  rect(0, 960, WIDTH, 60, GOLD),
  rect(0, 1020, WIDTH, 180, ROSE),
  ...range(27).map((n) => strand(30 + n * 59, 0, 5 + ((n * 5) % 4), 15)),
  ...[90, 560, 1040, 1510].map((x) => circle(x, 1000, 62, LEAF)),
);

/** The swing seen close, with the flowers tied to its ropes. */
export const swing = drawing(
  rect(0, 0, WIDTH, HEIGHT, CREAM),
  ...[430, 1170].map((x) => strand(x, 40, 17, 27)),
  rect(330, 840, 940, 90, ROSE),
  rect(330, 930, 940, 22, GOLD),
  ...range(9).map((n) => circle(400 + n * 100, 815, 34, n % 2 === 0 ? MARIGOLD : GOLD)),
);

/** The colours and cloths of the three days. */
export const board = drawing(
  rect(0, 0, WIDTH, HEIGHT, CREAM),
  ...[NIGHT, GOLD, MARIGOLD, ROSE, LEAF].map((fill, n) => rect(80 + n * 296, 80, 256, 380, fill)),
  rect(80, 520, 700, 600, ROSE),
  ...range(35).map((n) =>
    circle(150 + (n % 7) * 95, 590 + Math.floor(n / 7) * 115, 24, n % 2 === 0 ? GOLD : CREAM),
  ),
  rect(840, 520, 680, 600, NIGHT),
  ...range(8).map((n) => strand(900 + n * 80, 520, 6 + (n % 3) * 2, 18)),
);

/** The card the guests get. */
export const card = drawing(
  rect(0, 0, WIDTH, HEIGHT, ROSE),
  rect(420, 90, 760, 1020, CREAM),
  `<rect x="460" y="130" width="680" height="940" fill="none" stroke="${GOLD}" stroke-width="8"/>`,
  ...[540, 1060].map((x) => strand(x, 160, 7, 16)),
  ...["Rhea", "&amp;", "Aarav"].map(
    (word, n) =>
      `<text x="800" y="${560 + n * 130}" font-family="serif" font-size="${n === 1 ? 70 : 120}" text-anchor="middle" fill="${NIGHT}">${word}</text>`,
  ),
);
