import type { SubscriptionHistoryEntry } from "@ampm/core";

import {
  daysError,
  historyBy,
  historyTitle,
  reasonError,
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

  it("titles the history by what happened and who did it", () => {
    expect(historyTitle(entry({}))).toBe("Paused");
    expect(historyTitle(entry({ fromStatus: "suspended", toStatus: "active" }))).toBe("Resumed");
    expect(historyTitle(entry({ fromStatus: "expiring", toStatus: "active" }))).toBe(
      "Active again",
    );
    expect(historyTitle(entry({ kind: "created", fromStatus: null }))).toBe("Ordered");
    expect(historyTitle(entry({ kind: "extended", endsAt: "2027-03-01T06:00:00.000Z" }))).toMatch(
      /^Extended to 1 Mar 2027$/i,
    );
    expect(historyBy(entry({}))).toBe("Farah Finance");
    expect(historyBy(entry({ actorName: null }))).toBe("The team");
    expect(historyBy(entry({ by: "system", actorName: null }))).toBe("AMPM, by itself");
    expect(historyBy(entry({ by: "client", actorName: null }))).toBe("The client");
  });

  it("checks a reason and the days as the API does", () => {
    expect(reasonError("ok")).toBeDefined();
    expect(reasonError("Cheque bounced")).toBeUndefined();
    expect(reasonError("x".repeat(256))).toBeDefined();
    expect(daysError("30")).toBeUndefined();
    expect(daysError("0")).toBeDefined();
    expect(daysError("366")).toBeDefined();
    expect(daysError("2.5")).toBeDefined();
  });
});
