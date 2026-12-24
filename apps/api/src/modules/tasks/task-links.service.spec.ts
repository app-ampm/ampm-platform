import { describe, expect, it } from "vitest";

import { waitsFor } from "./task-links.service.js";

const pair = (taskId: string, dependsOnTaskId: string) => ({ taskId, dependsOnTaskId });

describe("waitsFor", () => {
  const pairs = [pair("cards", "proof"), pair("proof", "names"), pair("cards", "paper")];

  it("finds what a task waits for, through the ones between", () => {
    expect(waitsFor(pairs, "cards", "proof")).toBe(true);
    expect(waitsFor(pairs, "cards", "names")).toBe(true);
  });

  it("doesn't read it the other way round, or find what is not there", () => {
    expect(waitsFor(pairs, "names", "cards")).toBe(false);
    expect(waitsFor(pairs, "paper", "names")).toBe(false);
    expect(waitsFor([], "cards", "proof")).toBe(false);
  });

  it("ends on a circle that is there already", () => {
    expect(waitsFor([pair("a", "b"), pair("b", "a")], "a", "c")).toBe(false);
  });
});
