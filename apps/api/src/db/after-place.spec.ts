import { describe, expect, it } from "vitest";

import { afterPlace, during, justAfter } from "./after-place.js";

describe("what comes after a place", () => {
  it("is later by one key and the same by those before it", () => {
    const keys = [
      { same: { day: 1 }, later: { day: 2 } },
      { same: { hour: 3 }, later: { hour: 4 } },
      { same: { id: 5 }, later: { id: 6 } },
    ];
    expect(afterPlace<object>(keys)).toEqual({
      OR: [
        { AND: [{ day: 2 }] },
        { AND: [{ day: 1 }, { hour: 4 }] },
        { AND: [{ day: 1 }, { hour: 3 }, { id: 6 }] },
      ],
    });
  });

  it("leaves out what nothing comes after", () => {
    const keys = [
      { same: { day: null }, later: null },
      { same: { id: 5 }, later: { id: 6 } },
    ];
    expect(afterPlace<object>(keys)).toEqual({ OR: [{ AND: [{ day: null }, { id: 6 }] }] });
  });

  it("holds a whole millisecond", () => {
    const moment = new Date("2027-01-02T03:04:05.678Z");
    const next = new Date("2027-01-02T03:04:05.679Z");
    expect(during(moment)).toEqual({ gte: moment, lt: next });
    expect(justAfter(moment)).toEqual(next);
  });
});
