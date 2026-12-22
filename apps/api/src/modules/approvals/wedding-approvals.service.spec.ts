import type { ApprovalStatus } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { hasReminded } from "./approval-reminders.service.js";
import { keyState } from "./wedding-approvals.service.js";

describe("keyState (permission-matrix §7, D-318)", () => {
  const state = (...statuses: ApprovalStatus[]) =>
    keyState(
      "hotel_proposal",
      statuses.map((status) => ({ recordType: "hotel_proposal", status })),
    );

  it("is agreed once there is a yes and nothing of the kind waits", () => {
    expect(state("approved")).toBe("approved");
    expect(state("approved", "rejected")).toBe("approved");
    expect(state("approved", "submitted")).toBe("waiting");
  });

  it("stays open on a no, or on changes, with no yes beside it", () => {
    expect(state("rejected")).toBe("not_agreed");
    expect(state("revision_requested")).toBe("not_agreed");
  });

  it("holds nothing up when the family was never asked, whatever else they were asked", () => {
    expect(state()).toBe("not_asked");
    expect(keyState("hotel_proposal", [{ recordType: "contract", status: "submitted" }])).toBe(
      "not_asked",
    );
  });
});

describe("hasReminded", () => {
  const answerBy = new Date("2027-01-20T00:00:00.000Z");
  const said = (remindedAt: string | null, daysBefore = 2) =>
    hasReminded({ answerBy, remindedAt: remindedAt ? new Date(remindedAt) : null }, daysBefore);

  it("counts a reminder sent from the first day it was due, by India's calendar", () => {
    expect(said("2027-01-17T18:30:00.000Z"), "midnight in India on the 18th").toBe(true);
    expect(said("2027-01-19T06:00:00.000Z")).toBe(true);
  });

  it("does not count none, nor one AMPM sent by hand before that", () => {
    expect(said(null)).toBe(false);
    expect(said("2027-01-17T18:29:00.000Z")).toBe(false);
  });
});
