import { describe, expect, it } from "vitest";

import type { SubscriptionHistoryRow } from "./subscription-history.repository.js";
import { toSubscriptionHistoryEntry } from "./subscription-history.view.js";

const AT = new Date("2027-01-10T09:00:00.000Z");
const row = (over: Partial<SubscriptionHistoryRow>): SubscriptionHistoryRow => ({
  id: "0192f3a0-7d3e-7b1a-9c2f-000000000001",
  occurredAt: AT,
  action: "update",
  actorType: "user",
  actor: { name: "Asha Finance", userType: "staff" },
  beforeJson: null,
  afterJson: null,
  ...over,
});

describe("toSubscriptionHistoryEntry (D-216)", () => {
  it("reads a staff status move with its reason", () => {
    const entry = toSubscriptionHistoryEntry(
      row({
        beforeJson: { status: "active" },
        afterJson: { status: "suspended", reason: "Dispute" },
      }),
    );
    expect(entry).toMatchObject({
      kind: "status",
      by: "staff",
      actorName: "Asha Finance",
      fromStatus: "active",
      toStatus: "suspended",
      reason: "Dispute",
      endsAt: null,
    });
  });

  it("reads an extension by its new end date, and the System by no name", () => {
    const extended = toSubscriptionHistoryEntry(
      row({
        afterJson: { status: "active", endsAt: "2027-03-01T00:00:00.000Z", reason: "Goodwill" },
      }),
    );
    expect(extended).toMatchObject({ kind: "extended", endsAt: "2027-03-01T00:00:00.000Z" });
    const system = toSubscriptionHistoryEntry(
      row({
        actorType: "system",
        actor: null,
        beforeJson: { status: "active" },
        afterJson: { status: "expiring" },
      }),
    );
    expect(system).toMatchObject({ kind: "status", by: "system", actorName: null });
  });

  it("names no client, keeps a purchase as created, and drops what it does not know", () => {
    const created = toSubscriptionHistoryEntry(
      row({
        action: "create",
        actor: { name: "A Client", userType: "client" },
        afterJson: { status: "pending_payment", order: { amount: 1 } },
      }),
    );
    expect(created).toMatchObject({ kind: "created", by: "client", actorName: null });
    const odd = toSubscriptionHistoryEntry(row({ afterJson: { status: "unknown" } }));
    expect(odd).toMatchObject({ kind: "other", toStatus: null });
  });
});
