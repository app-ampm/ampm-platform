import { describe, expect, it } from "vitest";

import { bytesOf } from "./picture-bytes";

describe("bytesOf", () => {
  it("reads the bytes of a picture back from its text", () => {
    expect([...bytesOf("/9j/4A==")]).toEqual([0xff, 0xd8, 0xff, 0xe0]);
    expect(bytesOf("")).toHaveLength(0);
  });
});
