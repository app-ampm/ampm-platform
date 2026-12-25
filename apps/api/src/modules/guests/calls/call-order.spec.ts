import { AppError } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { callCursor, homesAfter, inCallOrder, type CallPlace } from "./call-order.js";

const place = (name: string, reason: CallPlace["reason"], from: string): CallPlace => ({
  id: `id-${name}`,
  name,
  reason,
  from,
});
const HOMES = [
  place("Wrong", "wrong_number", "2026-11-01"),
  place("bose", "quiet", "2026-11-10"),
  place("Asha", "quiet", "2026-11-10"),
  place("Long ago", "no_answer", "2026-11-05"),
  place("Named a day", "asked_back", "2026-11-12"),
];
const names = (homes: readonly CallPlace[]) => homes.map(({ name }) => name);

describe("the order of the calls (D-375)", () => {
  it("has those who named a day first, wrong numbers last, and the longest wait first in between", () => {
    expect(names(inCallOrder(HOMES))).toEqual(["Named a day", "Long ago", "Asha", "bose", "Wrong"]);
  });

  it("goes on after a page, even when its last home is off the list since", () => {
    const list = inCallOrder(HOMES);
    const [, , asha] = list;
    const cursor = asha && callCursor(asha);
    expect(names(homesAfter(list, cursor))).toEqual(["bose", "Wrong"]);
    const without = list.filter(({ name }) => name !== "Asha");
    expect(names(homesAfter(without, cursor))).toEqual(["bose", "Wrong"]);
    expect(homesAfter(list)).toHaveLength(5);
  });

  it("refuses a cursor it never gave", () => {
    expect(() => homesAfter(HOMES, "nothing")).toThrow(AppError);
  });
});
