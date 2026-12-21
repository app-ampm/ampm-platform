import type { PortalPlan } from "@ampm/core";

import { RENEWAL, TERM } from "./portal.fixtures";
import { planChip, planNotice, planTermLine, receiptLine } from "./plan-status.format";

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
    expect(planTermLine(TERM)).toBe("Runs to 10 Jan 2027");
    expect(planTermLine({ ...TERM, status: "expired" })).toBe("Ended on 10 Jan 2027");
    expect(planTermLine({ ...TERM, endsAt: null })).toBe("No end date");
  });

  it("warns of an ending or ended term, and says when a renewal starts", () => {
    expect(planNotice(plan({ current: { ...TERM, status: "expiring" } }))).toMatchObject({
      kind: "warning",
      title: "Your plan ends on 10 Jan 2027",
    });
    expect(planNotice(plan({ current: { ...TERM, status: "expired" } }))?.title).toBe(
      "Your plan ended on 10 Jan 2027",
    );
    expect(planNotice(plan({ next: RENEWAL }))).toMatchObject({
      kind: "success",
      body: "The new term starts on 10 Jan 2027 and runs to 10 Jan 2028.",
    });
  });

  it("needs no banner for a running plan or before the first payment", () => {
    expect(planNotice(plan({}))).toBeNull();
    expect(planNotice({ current: null, next: null, renewable: false })).toBeNull();
    expect(planNotice(plan({ current: { ...TERM, status: "suspended" } }))?.title).toBe(
      "Your plan is paused",
    );
  });

  it("describes a receipt", () => {
    expect(receiptLine("subscription", "gateway", "2026-11-08T12:00:00.000Z")).toBe(
      "Plan · Paid online · 8 Nov 2026",
    );
    expect(receiptLine("subscription", "bank_transfer", null)).toBe(
      "Plan · Bank transfer · Date to follow",
    );
  });
});
