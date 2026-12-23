import { describe, expect, it } from "vitest";

import { overviewOf } from "./tasks.view.js";

/** 11:30 on 23 December in India. */
const NOW = new Date("2026-12-23T06:00:00.000Z");
const on = (day: string | null, projectId: string | null, count: number) => ({
  dueDate: day === null ? null : new Date(`${day}T00:00:00.000Z`),
  projectId,
  count,
});

describe("overviewOf", () => {
  const names = new Map([
    ["k", "Kapoor"],
    ["s", "Shah"],
  ]);
  const groups = [
    on("2026-12-20", "k", 2),
    on("2026-12-23", "k", 1),
    on("2026-12-30", "s", 4),
    on("2026-12-31", null, 1),
    on(null, "s", 1),
  ];

  it("adds the groups up by when they are due", () => {
    const { counts } = overviewOf(groups, names, undefined, NOW);
    expect(counts).toEqual({ late: 2, today: 1, week: 4, later: 1, undated: 1 });
  });

  it("counts one wedding when asked, and still names every one, the busiest first", () => {
    const { counts, weddings } = overviewOf(groups, names, "k", NOW);
    expect(counts).toEqual({ late: 2, today: 1, week: 0, later: 0, undated: 0 });
    expect(weddings).toEqual([
      { id: "s", name: "Shah", open: 5, late: 0 },
      { id: "k", name: "Kapoor", open: 3, late: 2 },
    ]);
  });

  it("is all noughts when nothing is open", () => {
    const { counts, weddings } = overviewOf([], names, undefined, NOW);
    expect(Object.values(counts)).toEqual([0, 0, 0, 0, 0]);
    expect(weddings).toEqual([]);
  });
});
