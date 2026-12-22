import { describe, expect, it, vi } from "vitest";

import type { PrismaService } from "../../../db/prisma.service.js";
import { Prisma } from "../../../generated/prisma/client.js";
import type { AuditService } from "../../../policy/audit.service.js";
import { PaymentAttemptsService } from "./payment-attempts.service.js";
import type { PlanPayment } from "./payment-data.js";
import type { OpenAttemptRow, PaymentsRepository } from "./payments.repository.js";
import type { PlanRow } from "./plans.repository.js";

const TO: PlanPayment = {
  accountId: "account-1",
  subscriptionId: "subscription-1",
  plan: { id: "plan-1", priceAmount: new Prisma.Decimal("4999.00"), currency: "INR" } as PlanRow,
  actorId: "client-1",
};
const online: OpenAttemptRow = {
  id: "online",
  status: "initiated",
  method: "gateway",
  providerRef: "order_1",
};
const transfer: OpenAttemptRow = {
  id: "transfer",
  status: "pending",
  method: "bank_transfer",
  providerRef: null,
};

/** A plan with these attempts open; `changed` is one whose status moves before it can be closed. */
function harness(open: readonly OpenAttemptRow[], changed?: string) {
  const create = vi.fn(async (_data: unknown) => "new-payment");
  const markCancelled = vi.fn(async ({ id }: { id: string }) => id !== changed);
  const record = vi.fn(async (_event: { entityId: string; action: string }) => undefined);
  const service = new PaymentAttemptsService(
    {
      openAttempts: vi.fn(async () => open),
      markCancelled,
      create,
    } as unknown as PaymentsRepository,
    { record } as unknown as AuditService,
    {
      $transaction: vi.fn(async (fn: (tx: object) => Promise<unknown>) => fn({})),
    } as unknown as PrismaService,
  );
  const closed = () => markCancelled.mock.calls.map(([attempt]) => attempt.id);
  const audited = () => record.mock.calls.map(([event]) => `${event.action} ${event.entityId}`);
  return { service, create, closed, audited };
}

describe("PaymentAttemptsService: a plan has one open attempt (D-305)", () => {
  it("closes the online order and waits for the transfer the client chose instead", async () => {
    const { service, create, closed, audited } = harness([online]);
    await service.awaitTransfer(TO);
    expect(closed()).toEqual(["online"]);
    expect(create.mock.calls[0]?.[0]).toMatchObject({
      method: "bank_transfer",
      status: "pending",
      providerRef: null,
      paidAt: null,
      relatedId: "subscription-1",
    });
    expect(audited()).toEqual(["update online", "create new-payment"]);
  });

  it("keeps the transfer already waited for when the client asks again", async () => {
    const { service, create, closed } = harness([transfer]);
    await service.awaitTransfer(TO);
    expect(closed()).toEqual([]);
    expect(create).not.toHaveBeenCalled();
  });

  it("closes the transfer and any older order when the client pays online", async () => {
    const older = { ...online, id: "older", providerRef: "order_0" };
    const { service, closed } = harness([older, online, transfer]);
    await service.payOnline("subscription-1", "order_1");
    expect(closed()).toEqual(["older", "transfer"]);
  });

  it("writes no audit for one that was paid while it was being closed", async () => {
    const { service, audited } = harness([online, transfer], "online");
    await service.closeOpen("subscription-1", {} as Prisma.TransactionClient);
    expect(audited()).toEqual(["update transfer"]);
  });
});
