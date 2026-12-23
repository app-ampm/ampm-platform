import type { PaymentRemindersPolicy } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { lastTold, reminderDue, type Reminded } from "./reminder-days.js";

const POLICY: PaymentRemindersPolicy = {
  remindDaysBefore: 3,
  remindLateEveryDays: 7,
  remindLateTimes: 3,
};

/** Nine in the morning in India on a day of March 2027. */
const morning = (day: number) => new Date(Date.UTC(2027, 2, day, 3, 35));
const due: Reminded = {
  dueDate: new Date("2027-03-10T00:00:00.000Z"),
  sentAt: new Date("2027-02-20T10:00:00.000Z"),
  remindedAt: null,
};

describe("the day an invoice's reminder goes", () => {
  it.each([
    [6, null],
    [7, "payment.due_soon"],
    [10, "payment.due_soon"],
    [11, "payment.late"],
  ])("on the %s, when it is due on the 10th and nobody was reminded yet: %s", (day, key) => {
    expect(reminderDue(due, POLICY, morning(day))).toBe(key);
  });

  it("goes again only when its next day comes", () => {
    const told = (day: number) => ({ ...due, remindedAt: morning(day) });
    expect(reminderDue(told(7), POLICY, morning(9))).toBeNull();
    expect(reminderDue(told(11), POLICY, morning(17))).toBeNull();
    expect(reminderDue(told(11), POLICY, morning(18))).toBe("payment.late");
    expect(reminderDue(told(25), POLICY, morning(31))).toBeNull();
  });

  it("counts what they heard by hand, or when it was sent, as told", () => {
    expect(reminderDue({ ...due, sentAt: morning(9) }, POLICY, morning(10))).toBeNull();
    expect(reminderDue({ ...due, remindedAt: morning(12) }, POLICY, morning(13))).toBeNull();
    // Late at night in UTC is the next day in India.
    const evening = new Date("2027-03-07T20:00:00.000Z");
    expect(lastTold({ ...due, sentAt: evening })).toEqual(new Date("2027-03-08T00:00:00.000Z"));
    expect(lastTold({ ...due, sentAt: null })).toBeNull();
  });

  it("can be turned off, before and after", () => {
    const quiet = { ...POLICY, remindDaysBefore: 0, remindLateTimes: 0 };
    expect(reminderDue(due, quiet, morning(8))).toBeNull();
    expect(reminderDue(due, quiet, morning(20))).toBeNull();
    // With no late ones, the one before its day is not sent once the day has passed.
    expect(reminderDue(due, { ...POLICY, remindLateTimes: 0 }, morning(12))).toBeNull();
  });
});
