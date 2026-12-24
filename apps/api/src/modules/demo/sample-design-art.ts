/*
 * The pictures of the sample designs, drawn here so that they are nobody's work but AMPM's (GP-20, data.md): a stage,
 * the same seen close, a mood board and an invitation card. Each is an SVG that is kept as a JPEG, by the seed for
 * its synthetic wedding (D-336) and by `keepSampleArt` for the wedding a demo prospect looks around (D-337).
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

/**
 * "R & A", the initials of either sample couple, as the outlines of the display face (Rozha One, 300 to the em). They
 * are shapes and not text because the server that keeps the pictures has no fonts, and would leave the words out.
 */
const INITIALS = {
  r: "M69 -162L69 -85Q99 -85 109 -93Q119 -102 119 -122Q119 -143 109 -152Q98 -162 69 -162ZM187 3L174 3Q136 3 122 -13Q110 -26 106 -46Q104 -55 102 -62Q97 -79 82 -79L69 -79L69 -6L84 -6L84 0L9 0L9 -6L24 -6L24 -162L9 -162L9 -168L88 -168Q164 -168 164 -123Q164 -106 152 -94Q139 -83 119 -83L119 -81Q149 -81 160 -42Q166 -21 172 -12Q179 -3 187 -3Z",
  and: "M254 -65L254 -61Q254 -42 244 -24Q239 -16 233 -10Q227 -5 217 -1Q207 3 194 3Q161 3 133 -18Q124 -6 110 -2Q96 3 77 3Q59 3 45 -3Q31 -9 23 -19Q15 -28 11 -40Q8 -52 9 -63Q11 -75 18 -85Q25 -95 38 -103Q50 -110 68 -111Q67 -119 67 -125Q67 -150 84 -166Q102 -182 131 -182Q159 -182 173 -169Q187 -156 187 -139Q187 -122 174 -110Q161 -99 138 -99L137 -103Q144 -106 149 -118Q153 -129 153 -143Q153 -176 130 -176Q120 -176 113 -168Q107 -160 107 -146Q107 -133 116 -112Q126 -86 149 -63Q160 -89 179 -98Q198 -107 219 -100Q230 -97 235 -87Q241 -77 237 -67Q233 -57 224 -54Q216 -50 208 -53Q200 -57 196 -62Q193 -68 193 -73Q193 -86 188 -88Q180 -91 171 -83Q162 -75 155 -57Q182 -31 208 -31Q218 -31 226 -35Q234 -38 238 -43Q246 -54 247 -61L248 -65ZM57 -48Q63 -36 76 -25Q89 -15 102 -13Q116 -11 127 -23Q115 -33 103 -46Q77 -75 69 -105Q58 -98 54 -82Q50 -67 57 -48Z",
  a: "M190 -6L190 0L111 0L111 -6L129 -6L109 -48L48 -48L31 -6L54 -6L54 0L3 0L3 -6L23 -6L92 -171L99 -171L176 -6ZM51 -54L106 -54L76 -115Z",
} as const;

const letter = (which: keyof typeof INITIALS, x: number, scale: number): string =>
  `<path transform="translate(${x} 720) scale(${scale})" d="${INITIALS[which]}" fill="${NIGHT}"/>`;

/** The card the guests get, with one letter larger than the other, which the family asks about. */
export const card = drawing(
  rect(0, 0, WIDTH, HEIGHT, ROSE),
  rect(420, 90, 760, 1020, CREAM),
  `<rect x="460" y="130" width="680" height="940" fill="none" stroke="${GOLD}" stroke-width="8"/>`,
  ...[540, 1060].map((x) => strand(x, 160, 7, 16)),
  letter("r", 488, 1.3),
  letter("and", 755, 0.6),
  letter("a", 929, 0.95),
);
