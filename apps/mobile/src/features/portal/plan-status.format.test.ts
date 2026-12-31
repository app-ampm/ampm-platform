import type { PortalPlan } from "@ampm/core";

import { RENEWAL, TERM } from "./portal.fixtures";
import {
  daysLeftLabel,
  daysUsed,
  endedWords,
  paidLine,
  planChip,
  planNotice,
  planShareLeft,
  planTermLine,
  receiptLine,
  untilLabel,
} from "./plan-status.format";

const plan = (patch: Partial<PortalPlan>): PortalPlan => ({
  current: TERM,
  next: null,
  renewable: false,
  ...patch,
});

describe("plan status for the client (D-217)", () => {
  it("names the status in plain words", () => {
    expect(planChip("expiring")).toEqual({ label: "Ends soon", tone: "warning" });
    expect(planChip("suspended").label).toBe("Paused");
  });

  it("says when the term runs to, or when it ended", () => {
    expect(planTermLine(TERM)).toBe("Runs to 10 January 2027");
    expect(planTermLine({ ...TERM, status: "expired" })).toBe("Ended on 10 January 2027");
    expect(planTermLine({ ...TERM, endsAt: null })).toBe("No end date");
  });

  it("warns of an ending or ended term, and says when a renewal starts", () => {
    expect(planNotice(plan({ current: { ...TERM, status: "expiring" } }))).toMatchObject({
      kind: "warning",
      title: "Your plan ends on 10 January 2027",
    });
    expect(planNotice(plan({ current: { ...TERM, status: "expired" } }))?.title).toBe(
      "Your plan ended on 10 January 2027",
    );
    expect(planNotice(plan({ next: RENEWAL }))).toMatchObject({
      kind: "success",
      body: "The new term starts on 10 January 2027 and runs to 10 January 2028.",
    });
  });

  it("needs no banner for a running plan or before the first payment", () => {
    expect(planNotice(plan({}))).toBeNull();
    expect(planNotice({ current: null, next: null, renewable: false })).toBeNull();
    expect(planNotice(plan({ current: { ...TERM, status: "suspended" } }))?.title).toBe(
      "Your plan is paused",
    );
  });

  it("counts the days left, says until when, and how much of the term is still ahead", () => {
    const month = {
      ...TERM,
      startsAt: "2026-11-06T09:00:00.000Z",
      endsAt: "2026-12-06T09:00:00.000Z",
    };
    const now = new Date("2026-11-21T09:00:00.000Z");
    expect(daysLeftLabel(month, now)).toBe("15 days left");
    expect(untilLabel(month, now)).toBe("until 6 December");
    expect(planShareLeft(month, now)).toBeCloseTo(0.5);
    expect(daysLeftLabel(month, new Date("2026-12-05T08:00:00.000Z"))).toBe("1 day left");
    expect(daysLeftLabel(month, new Date("2026-12-06T08:00:00.000Z"))).toBe("ends today");
    expect(daysLeftLabel(month, new Date("2026-12-07T09:00:00.000Z"))).toBeNull();
    expect(daysLeftLabel({ ...month, endsAt: null }, now)).toBeNull();
    expect(planShareLeft({ ...month, startsAt: null }, now)).toBeNull();
  });

  it("says a month ended, and never sells over a plan AMPM paused", () => {
    const ended = {
      ...TERM,
      status: "expired" as const,
      startsAt: "2026-11-06T09:00:00.000Z",
      endsAt: "2026-12-06T09:00:00.000Z",
    };
    const now = new Date("2026-12-16T09:00:00.000Z");
    expect(endedWords(ended, now)).toMatchObject({
      title: "Your plan has ended",
      line: "It ended on 6 December. Nothing you saved is lost.",
      again: { title: "Open it again for a month" },
    });
    expect(endedWords({ ...TERM, status: "expired" }, now).again?.title).toBe("Open it again");
    expect(endedWords({ ...TERM, status: "suspended" }, now).again).toBeNull();
    expect(endedWords({ ...TERM, status: "cancelled" }, now).title).toBe("Your plan was cancelled");
  });

  it("counts the days used of a term with two ends", () => {
    const month = {
      startsAt: "2026-12-08T09:00:00.000Z",
      endsAt: "2027-01-07T09:00:00.000Z",
    };
    const at = (day: string) => daysUsed(month, new Date(`${day}T09:00:00.000Z`));
    expect(at("2026-12-30")?.line).toBe("22 of 30 days used");
    expect(at("2026-12-30")?.share).toBeCloseTo(22 / 30);
    expect(at("2027-02-01")).toEqual({ share: 1, line: "30 of 30 days used" });
    expect(daysUsed({ ...month, endsAt: null }, new Date())).toBeNull();
  });

  it("says when and how a plan was paid for", () => {
    expect(paidLine("gateway", "2026-12-08T09:00:00.000Z")).toBe("8 December 2026, online");
    expect(paidLine("bank_transfer", null)).toBe("bank transfer");
  });

  it("describes a receipt", () => {
    expect(receiptLine("subscription", "gateway", "2026-11-08T12:00:00.000Z")).toBe(
      "Plan, paid online, 8 November 2026",
    );
    expect(receiptLine("subscription", "bank_transfer", null)).toBe(
      "Plan, bank transfer, Date to follow",
    );
  });
});
