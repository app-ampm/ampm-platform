import { describe, expect, it } from "vitest";

import { downscaledSize } from "./downscaled-photo";

describe("downscaledSize", () => {
  it("brings the longest side to 2,560 px, never enlarging", () => {
    expect(downscaledSize(5000, 2500)).toEqual({ width: 2560, height: 1280 });
    expect(downscaledSize(3000, 4000)).toEqual({ width: 1920, height: 2560 });
    expect(downscaledSize(800, 600)).toEqual({ width: 800, height: 600 });
  });
});
