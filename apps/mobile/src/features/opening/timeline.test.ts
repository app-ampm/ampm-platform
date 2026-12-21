import { logoColors } from "@ampm/tokens";

import appJson from "../../../app.json";
import { LOGO, RING, ringPart } from "./logo";
import {
  doorAt,
  FULL,
  lettersAt,
  lineAt,
  OPENING_SCALE,
  quarterAt,
  quarterDrawn,
  QUARTERS,
  SHORT,
  SPLASH_STAR,
  SPLASH_WIDTH,
  starAt,
} from "./timeline";

const HEIGHT = 844;
const LINES = [
  ["full", FULL],
  ["short", SHORT],
] as const;

function splashSettings() {
  for (const plugin of appJson.expo.plugins)
    if (Array.isArray(plugin) && plugin[0] === "expo-splash-screen") return plugin[1];
  throw new Error("app.json has no expo-splash-screen settings");
}

describe.each(LINES)("the %s opening", (_name, line) => {
  it("starts on the splash screen's picture: the star alone, in the middle", () => {
    expect(starAt(0, line)).toMatchObject({ scale: SPLASH_STAR, opacity: 1 });
    expect(starAt(0, line).y).toBeCloseTo(0);
    expect(lineAt(0, line, HEIGHT).opacity).toBe(0);
    expect(lettersAt(0, line).opacity).toBe(0);
    expect(doorAt(0, line)).toBe(0);
    for (const quarter of [...QUARTERS.am, ...QUARTERS.pm])
      expect(ringPart(quarter.piece, quarter.from, quarterAt(0, line, quarter))).toBe("");
  });

  it("never shows a part of the ring that has no shape yet: iOS would fill the whole door with gold", () => {
    for (const quarter of [...QUARTERS.am, ...QUARTERS.pm])
      for (let time = 0; time <= line.open[1]; time += 4) {
        const { d, fillOpacity } = quarterDrawn(time, line, quarter);
        expect(fillOpacity).toBe(d === "" ? 0 : 1);
      }
  });

  it("has the whole logo before the halves part", () => {
    const [opens] = line.open;
    expect(starAt(opens, line)).toEqual({
      y: LOGO.star.y * OPENING_SCALE,
      scale: 1,
      opacity: 1,
    });
    expect(lettersAt(opens, line)).toEqual({ behind: 0, opacity: 1 });
    for (const quarter of [...QUARTERS.am, ...QUARTERS.pm])
      expect(quarterAt(opens, line, quarter)).toBe(quarter.to);
    expect(doorAt(opens, line)).toBe(0);
  });

  it("runs the line from top to bottom before the doors move, so nothing shows between them", () => {
    const { top, bottom } = lineAt(line.open[0], line, HEIGHT);
    expect(bottom * OPENING_SCALE).toBeCloseTo(HEIGHT / 2);
    expect(top * OPENING_SCALE).toBeCloseTo(-HEIGHT / 2);
  });

  it("ends with both doors off the screen and the star gone", () => {
    const [, end] = line.open;
    expect(doorAt(end, line)).toBe(1);
    expect(starAt(end, line).opacity).toBe(0);
  });
});

it("matches the splash screen in app.json", () => {
  expect(splashSettings()).toMatchObject({
    imageWidth: SPLASH_WIDTH,
    backgroundColor: logoColors.ink,
  });
});

it("is over quickly: under two and a half seconds, and under one after the first time", () => {
  expect(FULL.open[1]).toBeLessThan(2500);
  expect(SHORT.open[1]).toBeLessThan(1000);
});

it("takes the ring round clockwise from the top, one quarter after another", () => {
  const order = [QUARTERS.pm[0], QUARTERS.pm[1], QUARTERS.am[0], QUARTERS.am[1]];
  const starts = order.map((quarter) => {
    for (let time = 0; time <= FULL.open[0]; time += 4)
      if (quarterAt(time, FULL, quarter) > quarter.from) return time;
    throw new Error("a quarter never starts");
  });
  expect([...starts].sort((a, b) => a - b)).toEqual(starts);
  expect(new Set(starts).size).toBe(4);
});

it("draws the ring's two halves so that they meet on the line", () => {
  expect(QUARTERS.am[1].to).toBeGreaterThan(270);
  expect(QUARTERS.pm[0].from).toBeLessThan(270);
  expect(QUARTERS.am[0].from).toBeLessThan(90);
  expect(QUARTERS.pm[1].to).toBeGreaterThan(90);
  expect(QUARTERS.am[1].from).toBe(RING.upper[0]);
});
