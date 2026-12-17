import type { SubscriptionHistoryEntry } from "@ampm/core";

import {
  activationSourceLabel,
  daysError,
  historyByline,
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
    expect(activationSourceLabel("manual")).toBe("Payment recorded by staff");
    expect(activationSourceLabel(null)).toBe("Not activated yet");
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
    expect(historyByline(entry({}))).toMatch(/^Farah Finance · /);
    expect(historyByline(entry({ by: "system", actorName: null }))).toMatch(
      /^AMPM, automatically · /,
    );
    expect(historyByline(entry({ by: "client", actorName: null }))).toMatch(/^The client · /);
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
