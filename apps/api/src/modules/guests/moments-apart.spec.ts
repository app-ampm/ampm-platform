import { describe, expect, it } from "vitest";

import { momentsApart } from "./moments-apart.js";

describe("momentsApart", () => {
  it("keeps who came together in their order, by their ids as by their times", () => {
    const next = momentsApart(1_800_000_000_000);
    const people = Array.from({ length: 200 }, () => next());
    const ids = people.map(({ id }) => id);
    expect(ids.toSorted()).toEqual(ids);
    const times = people.map(({ createdAt }) => createdAt.getTime());
    expect(new Set(times).size).toBe(200);
    expect(times.toSorted()).toEqual(times);
  });
});
