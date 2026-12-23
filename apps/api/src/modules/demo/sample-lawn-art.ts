/*
 * A plan of the lawn for the sangeet, seen from above: the stage, the dance floor and the tables around it. Drawn here
 * like the sample designs (`sample-design-art.ts`), for Rhea's synthetic wedding and for the one a demo looks around.
 */
const WIDTH = 1600;
const HEIGHT = 1100;

const GRASS = "darkseagreen";
const PAPER = "oldlace";
const NIGHT = "indigo";
const ROSE = "mediumvioletred";
const GOLD = "goldenrod";
const WATER = "steelblue";

const rect = (x: number, y: number, w: number, h: number, fill: string, r = 0): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const circle = (x: number, y: number, r: number, fill: string): string =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;

const SEATS = 8;
/** A round table with its eight chairs. */
const table = (x: number, y: number): string => {
  const chairs = Array.from({ length: SEATS }, (_, seat) => {
    const turn = (seat / SEATS) * 2 * Math.PI;
    return circle(
      Math.round(x + 62 * Math.cos(turn)),
      Math.round(y + 62 * Math.sin(turn)),
      12,
      NIGHT,
    );
  });
  return chairs.join("") + circle(x, y, 44, PAPER);
};

const BESIDE_THE_FLOOR = [190, 390, 1210, 1410].flatMap((x) =>
  [470, 660, 850].map((y) => table(x, y)),
);
const BEHIND_IT = [590, 800, 1010].map((x) => table(x, 940));

/** The plan, as an SVG that is kept as a JPEG. It has no words: the server that keeps it has no fonts. */
export const lawn = [
  `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">`,
  rect(0, 0, WIDTH, HEIGHT, PAPER),
  rect(50, 50, 1500, 1000, GRASS, 40),
  rect(480, 100, 640, 190, ROSE, 12),
  rect(520, 130, 560, 130, GOLD, 8),
  rect(560, 360, 480, 400, PAPER, 8),
  ...[0, 1, 2, 3, 4].flatMap((column) =>
    [0, 1, 2, 3].map((row) =>
      (column + row) % 2 === 0 ? rect(560 + column * 96, 360 + row * 100, 96, 100, NIGHT) : "",
    ),
  ),
  ...[250, 1350].map((x) => circle(x, 210, 95, PAPER) + circle(x, 210, 76, WATER)),
  ...BESIDE_THE_FLOOR,
  ...BEHIND_IT,
  "</svg>",
].join("");
