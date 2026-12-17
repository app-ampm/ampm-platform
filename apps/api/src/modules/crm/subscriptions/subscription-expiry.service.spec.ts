import { describe, expect, it, vi } from "vitest";

import type { AppLogger } from "../../../common/logger.service.js";
import type { PrismaService } from "../../../db/prisma.service.js";
import type { Env } from "../../../env.js";
import type { SubscriptionStatus } from "../../../generated/prisma/client.js";
import type { JobQueue } from "../../../jobs/job-queue.js";
import type { AuditService } from "../../../policy/audit.service.js";
import type { PrincipalService } from "../../../policy/principal.service.js";
import type { ConfigService } from "../../admin/config/config.service.js";
import type { NotificationService } from "../../admin/notification/notification.service.js";
import type { StaffAlertRecipients } from "../../admin/notification/staff-alert-recipients.js";
import { SubscriptionExpiryService } from "./subscription-expiry.service.js";
import { SubscriptionNotices } from "./subscription-notices.js";
import type { SubscriptionTermsRepository } from "./subscription-terms.repository.js";
import type { SubscriptionsRepository } from "./subscriptions.repository.js";

const REF = { id: "sub-1", accountId: "account-1" };

/** One subscription in `status`, due for expiry or for the notice as asked; the repository CASes it. */
function harness(start: SubscriptionStatus, due: "expiry" | "notice", renewed = false) {
  let status = start;
  const record = vi.fn(async (_event: { before?: unknown; after?: unknown }) => undefined);
  const subscriptions = {
    findDueForExpiry: vi.fn(async () => (due === "expiry" ? [REF] : [])),
    findDueForExpiringNotice: vi.fn(async () => (due === "notice" ? [REF] : [])),
    transition: vi.fn(async (_id: string, from: SubscriptionStatus[], to: SubscriptionStatus) => {
      if (!from.includes(status)) return 0;
      status = to;
      return 1;
    }),
    accountClientUserIds: vi.fn(async () => ["client-1"]),
    accountSalesUserIds: vi.fn(async () => ["sales-1"]),
  };
  const queue = vi.fn(
    async (_n: { recipientId: string; templateKey: string; entityId: string }) => ({
      suppressed: false,
    }),
  );
  const invalidateEntitlements = vi.fn();
  const terms = { hasLaterTerm: vi.fn(async () => renewed) };
  const service = new SubscriptionExpiryService(
    subscriptions as unknown as SubscriptionsRepository,
    terms as unknown as SubscriptionTermsRepository,
    { record } as unknown as AuditService,
    new SubscriptionNotices(
      subscriptions as unknown as SubscriptionsRepository,
      { invalidateEntitlements } as unknown as PrincipalService,
      { queue } as unknown as NotificationService,
      { ids: vi.fn(async () => ["finance-1"]) } as unknown as StaffAlertRecipients,
      { info: vi.fn(), warn: vi.fn() } as unknown as AppLogger,
    ),
    { get: vi.fn(async () => ({ expiryNoticeDays: 30 })) } as unknown as ConfigService,
    { $transaction: (fn: (tx: unknown) => unknown) => fn({}) } as unknown as PrismaService,
    {} as JobQueue,
    { info: vi.fn(), warn: vi.fn() } as unknown as AppLogger,
    {} as Env,
  );
  const audited = () => record.mock.calls.map(([event]) => [event.before, event.after]);
  const told = () => queue.mock.calls.map(([n]) => [n.recipientId, n.templateKey, n.entityId]);
  return { service, audited, told, invalidateEntitlements, current: () => status };
}

describe("SubscriptionExpiryService moves (permission-matrix §7, D-202)", () => {
  it("steps an active subscription past its term through expiring, auditing each move", async () => {
    const { service, audited, current } = harness("active", "expiry");
    await service.runSweep();
    expect(current()).toBe("expired");
    expect(audited()).toEqual([
      [{ status: "active" }, { status: "expiring" }],
      [{ status: "expiring" }, { status: "expired" }],
    ]);
  });

  it("expires an expiring subscription with one audited move", async () => {
    const { service, audited, current } = harness("expiring", "expiry");
    await service.runSweep();
    expect(current()).toBe("expired");
    expect(audited()).toEqual([[{ status: "expiring" }, { status: "expired" }]]);
  });

  it("moves an active subscription in the notice window to expiring", async () => {
    const { service, audited, current } = harness("active", "notice");
    await service.runSweep();
    expect(current()).toBe("expiring");
    expect(audited()).toEqual([[{ status: "active" }, { status: "expiring" }]]);
  });

  it("tells the client and the account's Sales, each about their own subject (Flow 12, D-203)", async () => {
    const expiring = harness("active", "notice");
    await expiring.service.runSweep();
    expect(expiring.told()).toEqual([
      ["client-1", "subscription.expiring", "client-1"],
      ["sales-1", "subscription.expiring.sales", "account-1"],
    ]);
    const expired = harness("expiring", "expiry");
    await expired.service.runSweep();
    expect(expired.told()).toEqual([
      ["client-1", "subscription.expired", "client-1"],
      ["sales-1", "subscription.expired.sales", "account-1"],
    ]);
  });

  it("stays quiet when the client has already renewed, refreshing access only (D-217)", async () => {
    const expiring = harness("active", "notice", true);
    await expiring.service.runSweep();
    expect(expiring.current()).toBe("expiring");
    expect(expiring.told()).toEqual([]);
    const expired = harness("expiring", "expiry", true);
    await expired.service.runSweep();
    expect(expired.current()).toBe("expired");
    expect(expired.told()).toEqual([]);
    expect(expired.invalidateEntitlements).toHaveBeenCalledWith("client-1");
  });
});
