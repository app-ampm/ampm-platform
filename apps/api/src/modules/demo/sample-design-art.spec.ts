import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { board, card, stage, swing } from "./sample-design-art.js";

describe("the sample designs' drawings (D-337)", () => {
  it.each(Object.entries({ board, card, stage, swing }))(
    "%s is drawn from shapes alone, on a server that has no fonts",
    async (_name, drawing) => {
      expect(drawing).not.toContain("<text");
      const { width, height } = await sharp(Buffer.from(drawing)).metadata();
      expect([width, height]).toEqual([1600, 1200]);
    },
  );
});
