import type { CalendarEntry } from "@ampm/core";
import { describe, expect, it, vi } from "vitest";

import type { CalendarAsk } from "../../calendar/calendar-ask.js";
import type { StaffPrincipal } from "../../policy/principal.types.js";
import type { AnswerDays } from "../approvals/answer-days.service.js";
import type { VisitDays } from "../consultancy/visit-days.service.js";
import type { FunctionDays } from "../functions/function-days.service.js";
import type { WeddingOnCalendar } from "../projects/wedding-lists.repository.js";
import type { WeddingRecords } from "../projects/wedding-records.service.js";
import type { ShiftDays } from "../roster/shift-days.service.js";
import type { TaskDays } from "../tasks/task-days.service.js";
import type { PaymentDays } from "../wedding-payments/payment-days.service.js";
import { TeamCalendarReads } from "./team-calendar.service.js";

const midnight = (day: string) => new Date(`${day}T00:00:00.000Z`);
const wedding = (id: string, from: string, to: string, status = "planning") =>
  ({ id, name: `The ${id}`, dateFrom: midnight(from), dateTo: midnight(to), status }) as const;
const PM = {
  type: "staff",
  userId: "u1",
  memberships: [{ projectId: "sharma" }],
} as unknown as StaffPrincipal;

/** An entry a module answers with; only what the calendar itself looks at. */
const entry = (kind: string, title: string, day: string, time: string | null = null) =>
  ({ kind, id: title, title, day, time, wedding: { id: "sharma", name: "The sharma" } }) as never;

function reads(weddings: readonly object[], parts: Record<string, CalendarEntry[]> = {}) {
  const asked: Record<string, CalendarAsk> = {};
  const part = (name: string) => ({
    on: vi.fn((_: unknown, ask: CalendarAsk) => {
      asked[name] = ask;
      return Promise.resolve(parts[name] ?? []);
    }),
  });
  const records = { onCalendar: () => Promise.resolve(weddings as WeddingOnCalendar[]) };
  const service = new TeamCalendarReads(
    records as unknown as WeddingRecords,
    part("functions") as unknown as FunctionDays,
    part("shifts") as unknown as ShiftDays,
    part("visits") as unknown as VisitDays,
    part("tasks") as unknown as TaskDays,
    part("payments") as unknown as PaymentDays,
    part("answers") as unknown as AnswerDays,
  );
  return { service, asked };
}

const APRIL = { from: "2027-04-01", to: "2027-04-30" };

describe("the team's calendar (D-341)", () => {
  it("has a wedding on each of its days that has no function, within the days asked for", async () => {
    const weddings = [
      wedding("sharma", "2027-04-21", "2027-04-23"),
      wedding("mehta", "2027-03-30", "2027-04-01"),
      wedding("late", "2027-05-01", "2027-05-02"),
    ];
    const functions = [entry("function", "Sangeet", "2027-04-22", "19:30")];
    const { service } = reads(weddings, { functions });
    const found = await service.between(PM, APRIL);
    expect(found.map(({ kind, id, day, isMine }) => [kind, id, day, isMine])).toEqual([
      ["wedding", "mehta", "2027-04-01", false],
      ["wedding", "sharma", "2027-04-21", true],
      ["function", "Sangeet", "2027-04-22", undefined],
      ["wedding", "sharma", "2027-04-23", true],
    ]);
  });

  it("asks what is due only of weddings that are not over", async () => {
    const over = wedding("mehta", "2027-04-02", "2027-04-02", "closed");
    const { service, asked } = reads([wedding("sharma", "2027-04-21", "2027-04-21"), over]);
    await service.between(PM, APRIL);
    const ids = (name: string) => [...(asked[name]?.weddings.keys() ?? [])];
    for (const name of ["functions", "shifts", "visits"])
      expect(ids(name)).toEqual(["sharma", "mehta"]);
    for (const name of ["tasks", "payments", "answers"]) expect(ids(name)).toEqual(["sharma"]);
    expect(asked["tasks"]).toMatchObject(APRIL);
  });

  it("goes by day, what has no time first, then by the hour, what happens before what is due", async () => {
    const day = "2027-04-05";
    const { service } = reads([], {
      tasks: [
        entry("task", "Ring the caterer", day, "11:00"),
        entry("task", "Pay the florist", day),
      ],
      visits: [entry("visit", "The Lake Palace", day, "11:00")],
      payments: [entry("payment", "The second part", day)],
      answers: [entry("answer", "The mandap", "2027-04-04")],
    });
    const found = await service.between(PM, APRIL);
    expect(found.map(({ title }) => title)).toEqual([
      "The mandap",
      "The second part",
      "Pay the florist",
      "The Lake Palace",
      "Ring the caterer",
    ]);
  });
});
