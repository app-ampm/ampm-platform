import { Injectable } from "@nestjs/common";
import type { HandPaymentMethod } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { storedDay } from "../../../db/stored-times.js";
import { Prisma } from "../../../generated/prisma/client.js";

/** What a wedding's money is moved for: a milestone the client pays, or a bill AMPM pays. */
export type LedgerSubject = "payment_milestone" | "invoice";

const ENTRY_SELECT = {
  id: true,
  direction: true,
  relatedId: true,
  amount: true,
  paidAt: true,
  createdAt: true,
  method: true,
  reference: true,
  refundOfPaymentId: true,
  recordedBy: true,
} as const satisfies Prisma.PaymentSelect;

type EntryRow = Prisma.PaymentGetPayload<{ select: typeof ENTRY_SELECT }>;

/** One payment, with the name of whoever wrote it down. */
export type LedgerEntry = EntryRow & { readonly by: string | null };

/** Money that moved, as it is written down: its amount in rupees, to the paisa, and its day as "2027-01-15". */
export interface LedgerWrite {
  readonly amount: string;
  readonly paidOn: string;
  readonly method: HandPaymentMethod;
  readonly reference: string;
}

/** Whose money it is and what it was for. */
interface LedgerPlace {
  readonly accountId: string;
  readonly projectId: string;
  readonly subjectId: string;
  readonly actorId: string;
}

const LIVE = { status: "succeeded", deletedAt: null } as const satisfies Prisma.PaymentWhereInput;

const written = ({ amount, paidOn, method, reference }: LedgerWrite, place: LedgerPlace) => ({
  accountId: place.accountId,
  projectId: place.projectId,
  relatedId: place.subjectId,
  amount,
  paidAt: storedDay(paidOn),
  method,
  reference,
  status: "succeeded" as const,
  recordedBy: place.actorId,
  createdBy: place.actorId,
});

/**
 * A wedding's money in the payments ledger (D-325): what its client paid on a milestone and was given back, and
 * what AMPM paid a hotel or a vendor on a bill. The one way another module reads or writes `payments`; the
 * caller has shown that it reaches the wedding, and holds it while it writes. Money to a supplier is never
 * marked for a client (A-4, AC-36.6).
 */
@Injectable()
export class WeddingLedger {
  constructor(private readonly prisma: PrismaService) {}

  /** Everything that moved for these, the oldest first; refunds are entries of their own. */
  async on(
    subject: LedgerSubject,
    ids: readonly string[],
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<LedgerEntry[]> {
    if (ids.length === 0) return [];
    const rows = await tx.payment.findMany({
      where: { ...LIVE, relatedType: subject, relatedId: { in: [...ids] } },
      orderBy: [{ paidAt: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      select: ENTRY_SELECT,
    });
    return this.named(rows, tx);
  }

  /** What each of these has had, less what was given back; one with nothing is not in the answer. */
  async sums(
    subject: LedgerSubject,
    ids: readonly string[],
  ): Promise<ReadonlyMap<string, Prisma.Decimal>> {
    const groups = await this.prisma.payment.groupBy({
      by: ["relatedId", "purpose"],
      where: { ...LIVE, relatedType: subject, relatedId: { in: [...ids] } },
      _sum: { amount: true },
    });
    const sums = new Map<string, Prisma.Decimal>();
    for (const { relatedId, purpose, _sum } of groups) {
      if (relatedId === null) continue;
      const amount = _sum.amount ?? new Prisma.Decimal(0);
      const before = sums.get(relatedId) ?? new Prisma.Decimal(0);
      sums.set(relatedId, purpose === "refund" ? before.minus(amount) : before.plus(amount));
    }
    return sums;
  }

  /** One payment of this wedding, whichever way it went; null for one that is not there. */
  find(projectId: string, id: string, tx: Prisma.TransactionClient): Promise<EntryRow | null> {
    return tx.payment.findFirst({ where: { ...LIVE, id, projectId }, select: ENTRY_SELECT });
  }

  /** The client paid a part of their milestone, or all of it. */
  receive(entry: LedgerWrite, on: LedgerPlace, tx: Prisma.TransactionClient): Promise<string> {
    return this.write(tx, {
      ...written(entry, on),
      direction: "inbound",
      counterpartyType: "client",
      purpose: "milestone",
      relatedType: "payment_milestone",
      clientVisible: true,
    });
  }

  /** AMPM gave the client back some of what they had paid. */
  giveBack(
    entry: LedgerWrite,
    on: LedgerPlace & { readonly paymentId: string },
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    return this.write(tx, {
      ...written(entry, on),
      direction: "outbound",
      counterpartyType: "client",
      purpose: "refund",
      relatedType: "payment_milestone",
      refundOfPaymentId: on.paymentId,
      clientVisible: true,
    });
  }

  /** AMPM paid a hotel or a vendor. */
  payOut(
    entry: LedgerWrite,
    /** The hotel that was paid; null for a vendor, whom AMPM keeps by name alone. */
    on: LedgerPlace & { readonly hotelId: string | null },
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    const isHotel = on.hotelId !== null;
    return this.write(tx, {
      ...written(entry, on),
      direction: "outbound",
      counterpartyType: isHotel ? "hotel" : "vendor",
      counterpartyId: on.hotelId,
      purpose: isHotel ? "hotel_payment" : "vendor_payment",
      relatedType: "invoice",
      clientVisible: false,
    });
  }

  /** Takes off one that was written down by mistake; the row stays, marked deleted. */
  async takeOff(id: string, actorId: string, tx: Prisma.TransactionClient): Promise<void> {
    const gone = { deletedAt: new Date(), updatedBy: actorId };
    await tx.payment.update({ where: { id }, data: gone });
  }

  private async write(
    tx: Prisma.TransactionClient,
    data: Prisma.PaymentUncheckedCreateInput,
  ): Promise<string> {
    return (await tx.payment.create({ data, select: { id: true } })).id;
  }

  /** Names come from the users table, the recorded read shortcut (D-063). */
  private async named(rows: EntryRow[], tx: Prisma.TransactionClient): Promise<LedgerEntry[]> {
    const ids = [...new Set(rows.flatMap(({ recordedBy }) => recordedBy ?? []))];
    const people = await tx.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true },
    });
    const names = new Map(people.map(({ id, name }) => [id, name]));
    return rows.map((row) => ({ ...row, by: names.get(row.recordedBy ?? "") ?? null }));
  }
}
