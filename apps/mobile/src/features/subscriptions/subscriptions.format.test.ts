import type { SubscriptionHistoryEntry } from "@ampm/core";

import {
  daysError,
  historyDetail,
  historyTitle,
  planStandingLine,
  runningDaysUsed,
  subscriptionStatusNote,
} from "./subscriptions.format";

const entry = (over: Partial<SubscriptionHistoryEntry>): SubscriptionHistoryEntry => ({
  id: "018f0000-0000-7000-8000-0000000f0001",
  occurredAt: "2027-01-10T09:00:00.000Z",
  kind: "status",
  by: "staff",
  actorName: "Farah Finance",
  fromStatus: "active",
  toStatus: "suspended",
  reason: "Cheque bounced",
  endsAt: null,
  ...over,
});

describe("subscriptions.format", () => {
  it("says what each status means for the client", () => {
    expect(subscriptionStatusNote("suspended")).toMatch(
      /read-only access until the plan is resumed/,
    );
    expect(subscriptionStatusNote("pending_payment")).toMatch(/sees nothing of the plan/);
  });

  it("titles the history by what happened", () => {
    expect(historyTitle(entry({}))).toBe("Paused");
    expect(historyTitle(entry({ fromStatus: "suspended", toStatus: "active" }))).toBe("Resumed");
    expect(historyTitle(entry({ fromStatus: "expiring", toStatus: "active" }))).toBe(
      "Active again",
    );
    expect(historyTitle(entry({ kind: "created", fromStatus: null }))).toBe("Ordered");
    expect(historyTitle(entry({ kind: "extended", endsAt: "2027-03-01T06:00:00.000Z" }))).toMatch(
      /^Extended to 1 March 2027$/i,
    );
  });

  it("says when each thing happened, who did it and why", () => {
    const now = new Date("2027-02-01T09:00:00.000Z");
    const by = (over: Partial<SubscriptionHistoryEntry>) =>
      historyDetail(entry({ reason: null, ...over }), now);
    expect(historyDetail(entry({}), now)).toBe("10 January, by Farah Finance. Cheque bounced");
    expect(by({ actorName: null })).toBe("10 January, by the team");
    expect(by({ by: "system", actorName: null })).toBe("10 January, by the app");
    expect(by({ by: "client", actorName: null })).toBe("10 January, by the client");
  });

  it("counts the days only of a plan that runs", () => {
    const now = new Date("2027-01-23T06:00:00.000Z");
    const term = { startsAt: "2027-01-01T06:00:00.000Z", endsAt: "2027-01-31T06:00:00.000Z" };
    expect(planStandingLine({ status: "active", ...term }, now)).toBe("8 days left");
    expect(runningDaysUsed({ status: "active", ...term }, now)?.line).toBe("22 of 30 days used");
    expect(planStandingLine({ status: "suspended", ...term }, now)).toBe("Paused");
    expect(runningDaysUsed({ status: "suspended", ...term }, now)).toBeNull();
  });

  it("checks the days as the API does", () => {
    expect(daysError("30")).toBeUndefined();
    expect(daysError("0")).toBeDefined();
    expect(daysError("366")).toBeDefined();
    expect(daysError("2.5")).toBeDefined();
  });
});
