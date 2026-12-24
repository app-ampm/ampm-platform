import { Injectable } from "@nestjs/common";
import {
  errors,
  MAX_PAYMENTS_EACH,
  type PaymentEntryRequest,
  type WeddingPayments,
} from "@ampm/core";

import { moneyToDecimalString } from "../../common/money.js";
import type { Access } from "../../common/request-context.js";
import { isoDay } from "../../db/stored-times.js";
import { Prisma } from "../../generated/prisma/client.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { WeddingLedger, type LedgerEntry } from "../crm/ledger/wedding-ledger.js";
import { MilestoneStanding } from "./milestone-standing.service.js";
import { MilestonesRepository, NOT_SAID_PAID } from "./milestones.repository.js";
import type { MilestoneAt } from "./milestones.service.js";
import { PaymentNotices } from "./payment-notices.js";
import { PaymentReads } from "./payment-reads.service.js";
import { assertDayCame, PaymentWrites, type HeldPayments } from "./payment-writes.service.js";

/** One payment of one wedding. */
export interface PaymentAt {
  readonly projectId: string;
  readonly paymentId: string;
}

const isSameReference = (one: string | null, other: string): boolean =>
  one?.toLowerCase() === other.toLowerCase();

/** Refuses a second entry for the same transfer, and one more than anything holds. */
export function assertNewEntry(
  entries: readonly Pick<LedgerEntry, "reference" | "refundOfPaymentId">[],
  reference: string,
): void {
  if (entries.length >= MAX_PAYMENTS_EACH) {
    throw errors.conflict(`It holds ${MAX_PAYMENTS_EACH} payments at most`);
  }
  if (entries.some((entry) => isSameReference(entry.reference, reference))) {
    throw errors.conflict("A payment with that reference is written down here already");
  }
}

export const assertPaid = (paidOn: string): void =>
  assertDayCame(paidOn, "paidOn", "Write it down once the money has moved");

/** An entry as the ledger writes it. */
export const toWrite = ({ amount, ...rest }: PaymentEntryRequest) => ({
  ...rest,
  amount: moneyToDecimalString(amount),
});

/**
 * What a wedding's client paid, written down from the bank's statement (TW-81, D-325), and what AMPM gave back of
 * it (AC-36.6). Nothing about a wedding is paid online in the first release (Q4, Q10). Each entry moves its
 * milestone and the invoice for it by itself; one written down by mistake is taken off again.
 */
@Injectable()
export class MilestonePayments {
  constructor(
    private readonly writes: PaymentWrites,
    private readonly reads: PaymentReads,
    private readonly standing: MilestoneStanding,
    private readonly milestones: MilestonesRepository,
    private readonly ledger: WeddingLedger,
    private readonly notices: PaymentNotices,
  ) {}

  async add(
    principal: Principal,
    access: Access,
    { projectId, milestoneId }: MilestoneAt,
    request: PaymentEntryRequest,
  ): Promise<WeddingPayments> {
    assertPaid(request.paidOn);
    const actorId = staffId(principal);
    const { view, lead, isNowPaid } = await this.writes.on(
      principal,
      access,
      projectId,
      async (held) => {
        const { milestone, entries } = await this.standing.now(held, milestoneId);
        if (milestone.status === "waived") throw errors.conflict("AMPM let this milestone go");
        if (milestone.amount === null) throw errors.conflict("Say how much it is first");
        assertNewEntry(entries, request.reference);
        const on = placeOf(held, milestoneId, actorId);
        const id = await this.ledger.receive(toWrite(request), on, held.tx);
        await this.record(held, id, milestoneId, request);
        // The money they said they sent is this, or part of it: what is left is asked for as before.
        if (milestone.saidPaidAt) {
          await this.milestones.update(milestoneId, NOT_SAID_PAID, actorId, held.tx);
        }
        const settled = await this.standing.settle(held, milestoneId, actorId);
        const { projectLeadUserId } = held.wedding;
        return { view: await this.reads.after(held), lead: projectLeadUserId, ...settled };
      },
    );
    await this.notices.received(projectId, milestoneId, request.paidOn);
    if (isNowPaid) await this.notices.milestonePaid(projectId, lead, actorId);
    return view;
  }

  /** AMPM gave some of a payment back. Only what a client paid can be, and never more than it came to. */
  giveBack(
    principal: Principal,
    access: Access,
    { projectId, paymentId }: PaymentAt,
    request: PaymentEntryRequest,
  ): Promise<WeddingPayments> {
    assertPaid(request.paidOn);
    const actorId = staffId(principal);
    return this.writes.on(principal, access, projectId, async (held) => {
      const paid = await this.ledger.find(projectId, paymentId, held.tx);
      if (!paid?.relatedId) throw errors.notFound();
      if (paid.direction !== "inbound") {
        const message = "Only money the client paid can be given back to them";
        throw errors.validation([{ path: "paymentId", message }]);
      }
      const { entries } = await this.standing.now(held, paid.relatedId);
      assertWithin(paid, entries, request);
      assertNewEntry(entries, request.reference);
      const on = { ...placeOf(held, paid.relatedId, actorId), paymentId };
      const id = await this.ledger.giveBack(toWrite(request), on, held.tx);
      await this.record(held, id, paid.relatedId, { ...request, refundOf: paymentId });
      await this.standing.settle(held, paid.relatedId, actorId);
      return this.reads.after(held);
    });
  }

  /** Takes off a payment, or a refund, that was written down by mistake. */
  takeOff(
    principal: Principal,
    access: Access,
    { projectId, paymentId }: PaymentAt,
  ): Promise<WeddingPayments> {
    const actorId = staffId(principal);
    return this.writes.on(principal, access, projectId, async (held) => {
      const entry = await this.ledger.find(projectId, paymentId, held.tx);
      const isTheirs = entry?.direction === "inbound" || entry?.refundOfPaymentId;
      if (!entry?.relatedId || !isTheirs) throw errors.notFound();
      const { entries } = await this.standing.now(held, entry.relatedId);
      if (entries.some(({ refundOfPaymentId }) => refundOfPaymentId === entry.id)) {
        throw errors.conflict("Some of it was given back. Take that off first.");
      }
      await this.ledger.takeOff(entry.id, actorId, held.tx);
      const { amount, reference, relatedId } = entry;
      const before = { milestoneId: relatedId, amount: amount.toFixed(2), reference };
      await this.writes.record(held, "payment", {
        action: "delete",
        entityId: entry.id,
        before,
      });
      await this.standing.settle(held, entry.relatedId, actorId);
      return this.reads.after(held);
    });
  }

  private async record(
    held: HeldPayments,
    entityId: string,
    milestoneId: string,
    entry: PaymentEntryRequest & { readonly refundOf?: string },
  ): Promise<void> {
    const after = { milestoneId, ...toWrite(entry) };
    await this.writes.record(held, "payment", { action: "create", entityId, after });
  }
}

/** Where a payment on this milestone belongs in the ledger. */
const placeOf = ({ wedding }: HeldPayments, subjectId: string, actorId: string) => ({
  accountId: wedding.accountId,
  projectId: wedding.id,
  subjectId,
  actorId,
});

/** Refuses to give back more than is left of a payment, or before the day it was made (AC-36.6). */
function assertWithin(
  paid: Pick<LedgerEntry, "id" | "amount" | "paidAt">,
  entries: readonly LedgerEntry[],
  { amount, paidOn }: PaymentEntryRequest,
): void {
  const given = entries.filter(({ refundOfPaymentId }) => refundOfPaymentId === paid.id);
  const left = given.reduce<Prisma.Decimal>((sum, refund) => sum.minus(refund.amount), paid.amount);
  if (new Prisma.Decimal(moneyToDecimalString(amount)).gt(left)) {
    const message = "That is more than is left of the payment";
    throw errors.validation([{ path: "amount", message }]);
  }
  if (paid.paidAt !== null && paidOn < isoDay(paid.paidAt)) {
    const message = "It can’t be given back before it was paid";
    throw errors.validation([{ path: "paidOn", message }]);
  }
}
