import { describe, expect, it } from "vitest";

import { uuid } from "../schemas/common";
import { timedUuid } from "./ids";

const RANDOM = "3f2b8c1a-5d6e-4f70-9a1b-2c3d4e5f6a7b";

describe("an id made on a phone", () => {
  it("is a version 7 UUID with the time in front and the phone's own randomness behind", () => {
    const id = timedUuid(RANDOM, 0x0192_f3a0_7d3e);
    expect(id).toBe("0192f3a0-7d3e-7f70-9a1b-2c3d4e5f6a7b");
    expect(uuid.parse(id)).toBe(id);
  });

  it("sorts after one made earlier, even by a phone whose clock was never set", () => {
    expect(timedUuid(RANDOM, 1_000) < timedUuid(RANDOM, 2_000)).toBe(true);
    expect(uuid.parse(timedUuid(RANDOM, -5))).toMatch(/^00000000-0000-7/);
  });
});
