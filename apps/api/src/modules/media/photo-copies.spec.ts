import { describe, expect, it } from "vitest";

import { copyKeysOf, everyCopyOf, mediumKeyOf, mimeTypeOf, rowKeyOf } from "./photo-copies.js";

const KEY = "hotel/h1/k1";

describe("a photo's copies (D-469)", () => {
  it("finds the middle copy by the large one, which is the one on the row", () => {
    const { webKey } = copyKeysOf(KEY);
    expect(mediumKeyOf(webKey)).toBe(`${KEY}.medium.webp`);
    expect(rowKeyOf(mediumKeyOf(webKey))).toBe(webKey);
  });

  it("gives a photo from before the copy it has", () => {
    expect(mediumKeyOf(`${KEY}.web`)).toBe(`${KEY}.web`);
    expect(rowKeyOf(`${KEY}.web`)).toBe(`${KEY}.web`);
  });

  it("sends a copy as a WebP, and everything else as what it is", () => {
    const { webKey, thumbnailKey } = copyKeysOf(KEY);
    const types = [webKey, mediumKeyOf(webKey), thumbnailKey, `${KEY}.web`, KEY].map((key) =>
      mimeTypeOf(key, "image/jpeg"),
    );
    expect(types).toEqual(["image/webp", "image/webp", "image/webp", "image/jpeg", "image/jpeg"]);
  });

  it("names every file beside the original, those of before too", () => {
    const endings = everyCopyOf(KEY).map((key) => key.slice(KEY.length));
    expect(endings).toEqual([".web.webp", ".medium.webp", ".thumb.webp", ".web", ".thumb"]);
  });
});
