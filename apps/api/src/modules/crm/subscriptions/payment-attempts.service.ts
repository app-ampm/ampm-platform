import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { AuditService } from "../../../policy/audit.service.js";
import { awaitedTransferData, type PlanPayment } from "./payment-data.js";
import {
  PaymentsRepository,
  type OpenAttemptRow,
  type PaymentWriteData,
} from "./payments.repository.js";

/**
 * The payments tried towards one plan (D-305). At most one is open at a time: an online order nobody has
 * paid, or a bank transfer the client said they will make. Turning from one to the other closes the
 * first, and so does the plan opening or being cancelled, so Finance never reads a try that is over as one
 * to wait for. A closed payment is `cancelled`, which the lists of money leave out and the audit keeps; if
 * its money lands after all, activation still finds it by its order and marks it paid.
 *
 * Payments are RESTRICTED-FINANCE records, so every create and change here is audited with before and
 * after in the same transaction (permission-matrix §9).
 */
@Injectable()
export class PaymentAttemptsService {
  constructor(
    private readonly payments: PaymentsRepository,
    private readonly audit: AuditService,
    private readonly prisma: PrismaService,
  ) {}

  /** Writes a payment and its audit. */
  async record(data: PaymentWriteData): Promise<void> {
    await this.prisma.$transaction((tx) => this.recordInTx(data, tx));
  }

  /** The client will pay by bank transfer: it becomes the plan's open attempt, once however often they ask. */
  async awaitTransfer(to: PlanPayment): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const isTransfer = (attempt: OpenAttemptRow) => attempt.method === "bank_transfer";
      const kept = await this.closeOpen(to.subscriptionId, tx, isTransfer);
      if (kept.length === 0) await this.recordInTx(awaitedTransferData(to), tx);
    });
  }

  /** The client pays online through this order: every other open attempt closes. */
  async payOnline(subscriptionId: string, orderId: string): Promise<void> {
    await this.prisma.$transaction((tx) =>
      this.closeOpen(subscriptionId, tx, (attempt) => attempt.providerRef === orderId),
    );
  }

  /**
   * Closes the plan's open attempts, but for those `isKept` keeps, which it returns. One that is paid or
   * fails meanwhile is left as it then stands.
   */
  async closeOpen(
    subscriptionId: string,
    tx: Prisma.TransactionClient,
    isKept: (attempt: OpenAttemptRow) => boolean = () => false,
  ): Promise<readonly OpenAttemptRow[]> {
    const open = await this.payments.openAttempts(subscriptionId, tx);
    for (const attempt of open.filter((candidate) => !isKept(candidate))) {
      if (!(await this.payments.markCancelled(attempt, tx))) continue;
      await this.audit.record(
        {
          action: "update",
          entityType: "payment",
          entityId: attempt.id,
          before: { status: attempt.status },
          after: { status: "cancelled" },
        },
        tx,
      );
    }
    return open.filter(isKept);
  }

  private async recordInTx(data: PaymentWriteData, tx: Prisma.TransactionClient): Promise<void> {
    const paymentId = await this.payments.create(data, tx);
    await this.audit.record(
      {
        action: "create",
        entityType: "payment",
        entityId: paymentId,
        after: {
          status: data.status,
          purpose: data.purpose,
          method: data.method,
          amount: data.amount.toString(),
          // What Finance typed, on a payment recorded by hand: the trail shows what was entered (D-262).
          ...(data.reference === null ? {} : { reference: data.reference, paidAt: data.paidAt }),
        },
      },
      tx,
    );
  }
}
