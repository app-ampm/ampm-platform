import type { WeddingLate } from "@ampm/core";

import { WEDDING_ID } from "../weddings/weddings.test-utils";
import { lateLines, lateSummary } from "./late.format";
import {
  inr,
  LATE,
  MILESTONE_ID,
  NOTHING_LATE,
  OPTION_ID,
  TASK_ID,
  UNCHOSEN,
  UNSIGNED,
} from "./late.test-utils";

const NOW = new Date("2026-11-06T06:30:00.000Z");

const lines = (parts: Partial<WeddingLate>) =>
  lateLines(WEDDING_ID, { ...NOTHING_LATE, ...parts }, NOW);
const line = (parts: Partial<WeddingLate>) => lines(parts)[0];
const owed = (minor: number, count: number, saysPaid = false) => ({
  count,
  owed: inr(minor),
  oldest: { id: MILESTONE_ID, name: "The second part", dueDate: "2026-11-01", saysPaid },
});

describe("what is late in a line, on the team's home", () => {
  it("counts the tasks and the vendors, and adds up what was not paid", () => {
    expect(lateSummary(LATE)).toBe(
      "Four late tasks, ₹12,50,000 not paid and two vendors not confirmed",
    );
  });

  it("says only what is late", () => {
    const { tasks } = LATE;
    const one = tasks ? { ...tasks, count: 1 } : null;
    expect(lateSummary({ ...NOTHING_LATE, tasks: one })).toBe("One late task");
    expect(lateSummary({ ...NOTHING_LATE, vendors: [UNSIGNED] })).toBe("One vendor not confirmed");
  });

  it("counts the payments while none of them has an amount", () => {
    expect(lateSummary({ ...NOTHING_LATE, payments: owed(0, 1) })).toBe("One payment late");
    expect(lateSummary({ ...NOTHING_LATE, payments: owed(0, 2) })).toBe("Two payments late");
  });
});

describe("checks that are late (D-401)", () => {
  const oldest = { title: "Fire permit", function: "Sangeet", dueAt: "2026-11-05T12:30:00.000Z" };

  it("are named while there is one, and counted when there are more, opening the wedding's checks", () => {
    const href = { pathname: "/weddings/[projectId]/readiness", params: { projectId: WEDDING_ID } };
    expect(lateSummary({ ...NOTHING_LATE, checks: { count: 2, oldest } })).toBe("Two late checks");
    expect(line({ checks: { count: 1, oldest } })).toEqual({
      key: "checks",
      title: "Fire permit",
      detail: "Before the Sangeet, was due 5 November, 18:00",
      href,
    });
    expect(line({ checks: { count: 2, oldest } })).toMatchObject({
      title: "Two checks are late",
      detail: "Fire permit (Sangeet) was due 5 November, 18:00",
      href,
    });
  });
});

describe("what is late on a wedding's own page", () => {
  it("has a row for each part that has something, and none for the rest", () => {
    expect(lines(LATE).map(({ key }) => key)).toEqual(["tasks", "payments", "vendors"]);
    expect(lines({})).toEqual([]);
  });

  it("opens the task when it is the only one, and the wedding's tasks when there are more", () => {
    const { tasks } = LATE;
    expect(line({ tasks })).toMatchObject({
      title: "Four tasks are late",
      detail: "Confirm the mandap has waited longest: four days late",
      href: { pathname: "/tasks", params: { wedding: WEDDING_ID } },
    });
    expect(line({ tasks: tasks ? { ...tasks, count: 1 } : null })).toMatchObject({
      title: "Confirm the mandap",
      detail: "Four days late",
      href: { params: { taskId: TASK_ID } },
    });
  });

  it("says how much was due and when, and that the family says it is paid", () => {
    expect(line({ payments: owed(125_000_000, 1, true) })).toMatchObject({
      title: "₹12,50,000 was due 1 November",
      detail: "The second part. The family says it is paid",
      href: { params: { projectId: WEDDING_ID, milestoneId: MILESTONE_ID } },
    });
    expect(line({ payments: owed(0, 1) })).toMatchObject({
      title: "The second part was due 1 November",
      detail: "It has no amount yet",
    });
  });

  it("adds several payments up, and names the one that has waited longest", () => {
    expect(line({ payments: owed(125_000_000, 3, true) })).toMatchObject({
      title: "₹12,50,000 is late, over three payments",
      detail: "The second part was due 1 November. The family says it is paid",
      href: { pathname: "/weddings/[projectId]/payments" },
    });
    expect(line({ payments: owed(0, 2) })?.title).toBe("Two payments are late");
  });

  it("names the vendor who has not signed, and opens it", () => {
    expect(line({ vendors: [UNSIGNED] })).toMatchObject({
      title: "Raga Sound hasn’t signed",
      detail: "Music (Sangeet), on 20 Nov",
      href: { params: { projectId: WEDDING_ID, optionId: OPTION_ID } },
    });
  });

  it("names the work nobody is chosen for, and opens the wedding's vendors", () => {
    expect(line({ vendors: [UNCHOSEN] })).toMatchObject({
      title: "Nobody is chosen for photography",
      detail: "It is on 19 Nov",
      href: { pathname: "/weddings/[projectId]/vendors" },
    });
  });

  it("names two in one row, and counts them from the third on, which fits a phone", () => {
    expect(line({ vendors: [UNCHOSEN, UNSIGNED] })).toMatchObject({
      title: "Two vendors aren’t confirmed",
      detail: "Raga Sound hasn’t signed. Nobody is chosen for photography",
      href: { pathname: "/weddings/[projectId]/vendors" },
    });
    const catering = { ...UNCHOSEN, category: "Catering", function: "Mehendi" };
    expect(line({ vendors: [UNCHOSEN, catering, UNSIGNED] })).toMatchObject({
      title: "Three vendors aren’t confirmed",
      detail: "One hasn’t signed. Nobody is chosen for two kinds of work",
    });
    expect(line({ vendors: [UNSIGNED, UNSIGNED, UNSIGNED] })?.detail).toBe("Three haven’t signed");
  });
});
