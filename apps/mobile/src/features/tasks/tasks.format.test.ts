import type { TaskOverview } from "@ampm/core";

import {
  boardTitle,
  dueInFull,
  dueWords,
  lateSentence,
  lateWords,
  taskFor,
  taskLine,
  taskMarkers,
} from "./tasks.format";

/** Friday 6 November 2026, noon in India. */
const NOW = new Date("2026-11-06T06:30:00.000Z");
const due = (dueDate: string | null, dueTime: string | null = null) => ({ dueDate, dueTime });

describe("when a task is due", () => {
  it("says the day of a late one, the time of today's and the weekday of one to come", () => {
    expect(dueWords(due("2026-11-04"), NOW)).toBe("Due 4 Nov");
    expect(dueWords(due("2026-11-06", "14:00"), NOW)).toBe("14:00");
    expect(dueWords(due("2026-11-06"), NOW)).toBe("Today");
    expect(dueWords(due("2026-11-09", "14:00"), NOW)).toBe("Mon 9 Nov");
    expect(dueWords(due(null), NOW)).toBeUndefined();
  });

  it("says the whole of it on its page", () => {
    expect(dueInFull(due("2026-11-09", "14:00"))).toBe("Mon 9 November 2026 at 14:00");
    expect(dueInFull(due("2026-11-09"))).toBe("Mon 9 November 2026");
    expect(dueInFull(due(null))).toBeNull();
  });

  it("counts how late it is", () => {
    expect(lateWords("2026-11-04", NOW)).toBe("Two days late");
    expect(lateWords("2026-11-05", NOW)).toBe("One day late");
    expect(lateWords("2026-11-06", NOW)).toBeUndefined();
    expect(lateWords(null, NOW)).toBeUndefined();
  });
});

describe("the line under a task of a list", () => {
  const plain = {
    wedding: null,
    function: null,
    status: "not_started",
    closedAt: null,
    ...due(null),
  } as const;
  const line = (changes: Partial<Parameters<typeof taskLine>[0]>) =>
    taskLine({ ...plain, ...changes }, NOW);

  it("says what it is for, and by when", () => {
    expect(line({})).toBe("AMPM");
    expect(line(due("2026-11-04"))).toBe("AMPM, two days late");
    expect(line(due("2026-11-06"))).toBe("AMPM, today");
    expect(line(due("2026-11-06", "14:00"))).toBe("AMPM, by 14:00");
    expect(line(due("2026-11-09"))).toBe("AMPM, by Monday");
    expect(line(due("2027-02-14"))).toBe("AMPM, by 14 February");
  });

  it("says when it closed, not when it was due", () => {
    const closedAt = "2026-11-05T09:00:00.000Z";
    const late = due("2026-11-04");
    expect(line({ ...late, closedAt, status: "completed" })).toBe("AMPM, done 5 November");
    expect(line({ ...late, closedAt, status: "cancelled" })).toBe("AMPM, cancelled 5 November");
  });
});

describe("the board's heading", () => {
  const counts = { late: 3, today: 3, week: 6, later: 9, undated: 2 };
  const wedding = (name: string, late: number) => ({ id: name, name, open: 9, late });
  const board = (weddings: TaskOverview["weddings"], late = 3): TaskOverview => ({
    counts: { ...counts, late },
    weddings,
  });

  it("counts what is due by the end of the week", () => {
    expect(boardTitle(counts)).toBe("12 to do this week");
    expect(boardTitle({ ...counts, late: 0, today: 0, week: 0 })).toBe("Nothing due this week");
    expect(boardTitle(undefined)).toBe("Tasks");
  });

  it("names the wedding that has all of what is late", () => {
    const kapoor = wedding("Kapoor and Shah", 3);
    expect(lateSentence(board([kapoor, wedding("Mehta", 0)]), true)).toBe(
      "Three are late, all for Kapoor and Shah",
    );
    const two = board([wedding("Kapoor", 2), wedding("Mehta", 1)]);
    expect(lateSentence(two, true)).toBe("Three are late");
    expect(lateSentence(board([wedding("Mehta", 1)], 1), true)).toBe("One is late, for Mehta");
  });

  it("only counts them when one wedding is asked about, or some are on none", () => {
    expect(lateSentence(board([wedding("Kapoor", 3)]), false)).toBe("Three are late");
    expect(lateSentence(board([wedding("Kapoor", 2)]), true)).toBe("Three are late");
    expect(lateSentence(board([], 0), true)).toBe("Nothing is late");
  });
});

describe("what a list says of a task", () => {
  const plain = {
    status: "not_started",
    priority: "normal",
    waitingFor: 0,
    isUnattended: false,
    closedAt: null,
  } as const;
  const labels = (task: Parameters<typeof taskMarkers>[0]) =>
    taskMarkers(task).map(({ label }) => label);

  it("is nothing for a plain one", () => {
    expect(labels(plain)).toEqual([]);
  });

  it("is what someone should know before opening it", () => {
    expect(labels({ ...plain, status: "blocked", priority: "urgent", isUnattended: true })).toEqual(
      ["Nobody is on it", "Stuck", "Urgent"],
    );
    expect(labels({ ...plain, waitingFor: 2 })).toEqual(["Waits for another"]);
  });

  it("is only that it was cancelled, once it is closed", () => {
    const closedAt = "2026-11-06T06:30:00.000Z";
    expect(labels({ ...plain, status: "completed", priority: "urgent", closedAt })).toEqual([]);
    expect(labels({ ...plain, status: "cancelled", closedAt })).toEqual(["Cancelled"]);
  });

  it("names the wedding and its function, or AMPM", () => {
    const wedding = { id: "w", name: "Ananya & Kabir" };
    const fn = { id: "f", name: "Sangeet", typeKey: "sangeet" };
    expect(taskFor({ wedding, function: fn })).toBe("Ananya & Kabir, Sangeet");
    expect(taskFor({ wedding, function: null })).toBe("Ananya & Kabir");
    expect(taskFor({ wedding: null, function: null })).toBe("AMPM");
  });
});
