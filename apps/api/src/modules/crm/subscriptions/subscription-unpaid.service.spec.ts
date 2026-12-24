import { describe, expect, it, vi } from "vitest";

import type { AppLogger } from "../../../common/logger.service.js";
import type { PrismaService } from "../../../db/prisma.service.js";
import type { Env } from "../../../env.js";
import type { SubscriptionStatus } from "../../../generated/prisma/client.js";
import type { JobQueue } from "../../../jobs/job-queue.js";
import type { AuditService } from "../../../policy/audit.service.js";
import type { ConfigService } from "../../admin/config/config.service.js";
import type { PaymentAttemptsService } from "./payment-attempts.service.js";
import { SubscriptionUnpaidService } from "./subscription-unpaid.service.js";
import type { SubscriptionsRepository } from "./subscriptions.repository.js";

const NOW = new Date("2026-12-17T12:00:00.000Z");

/** Two stale orders, one of which a capture has paid; the repository CASes each. */
function harness() {
  const status = new Map<string, SubscriptionStatus>([
    ["unpaid", "pending_payment"],
    ["paid", "pending_payment"],
  ]);
  const findUnpaidBefore = vi.fn(async (_cutoff: Date) => [
    { id: "unpaid", accountId: "a1" },
    { id: "paid", accountId: "a2" },
  ]);
  const subscriptions = {
    findUnpaidBefore,
    hasSucceededPayment: vi.fn(async (id: string) => id === "paid"),
    transition: vi.fn(async (id: string, from: SubscriptionStatus[], to: SubscriptionStatus) => {
      if (!from.includes(status.get(id) ?? "active")) return 0;
      status.set(id, to);
      return 1;
    }),
  };
  const record = vi.fn(async () => undefined);
  const closeOpen = vi.fn(async (_id: string) => []);
  const service = new SubscriptionUnpaidService(
    subscriptions as unknown as SubscriptionsRepository,
    { closeOpen } as unknown as PaymentAttemptsService,
    { record } as unknown as AuditService,
    {
      get: vi.fn(async () => ({ expiryNoticeDays: 7, unpaidOrderDays: 7 })),
    } as unknown as ConfigService,
    { $transaction: (fn: (tx: unknown) => unknown) => fn({}) } as unknown as PrismaService,
    {} as JobQueue,
    { info: vi.fn(), warn: vi.fn() } as unknown as AppLogger,
    {} as Env,
  );
  return { service, status, record, closeOpen, findUnpaidBefore };
}

describe("SubscriptionUnpaidService (D-214)", () => {
  it("cancels an order older than the window, never one a capture has paid, and only once", async () => {
    const { service, status, record, closeOpen, findUnpaidBefore } = harness();
    expect(await service.runSweep(NOW)).toEqual({ cancelled: 1 });
    expect(findUnpaidBefore.mock.calls[0]?.[0]).toEqual(new Date("2026-12-10T12:00:00.000Z"));
    expect(status.get("unpaid")).toBe("cancelled");
    expect(status.get("paid")).toBe("pending_payment");
    expect(record).toHaveBeenCalledTimes(1);
    // What was still open towards it closes with it; the paid one keeps its own (D-305).
    expect(closeOpen.mock.calls.map(([id]) => id)).toEqual(["unpaid"]);
    expect(await service.runSweep(NOW)).toEqual({ cancelled: 0 });
  });
});
