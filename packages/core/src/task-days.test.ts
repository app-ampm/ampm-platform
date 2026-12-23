import { describe, expect, it } from "vitest";

import { taskWeekEnds, taskWhen } from "./task-days";

const NOON = new Date("2026-12-23T06:30:00.000Z");

describe("taskWhen", () => {
  it("groups a task by the day it is due", () => {
    const groups = ["2026-12-22", "2026-12-23", "2026-12-24", "2026-12-30", "2026-12-31"];
    expect(groups.map((day) => taskWhen(day, NOON))).toEqual([
      "late",
      "today",
      "week",
      "week",
      "later",
    ]);
    expect(taskWhen(null, NOON)).toBe("undated");
    expect(taskWeekEnds(NOON)).toBe("2026-12-30");
  });

  it("counts by India's day, which starts at half past six in the evening in UTC", () => {
    expect(taskWhen("2026-12-23", new Date("2026-12-23T18:29:00.000Z"))).toBe("today");
    expect(taskWhen("2026-12-23", new Date("2026-12-23T18:31:00.000Z"))).toBe("late");
  });
});
