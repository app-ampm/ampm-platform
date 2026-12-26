import { Injectable } from "@nestjs/common";

import { Prisma } from "../../generated/prisma/client.js";
import { WeddingLedger, type LedgerEntry } from "../crm/ledger/wedding-ledger.js";
import { supplierOf } from "./bill.view.js";
import { isTheirs } from "./family-payments.view.js";
import { InvoicesRepository, type InvoiceRow } from "./invoices.repository.js";
import { PaymentReads } from "./payment-reads.service.js";
import { movedOn, stillDue } from "./payment-standing.js";

const NOTHING = new Prisma.Decimal(0);

/** A supplier's bill that stands, with what AMPM still has to pay of it. */
export interface StandingBill {
  readonly id: string;
  readonly supplier: string;
  readonly number: string;
  readonly amount: Prisma.Decimal;
  readonly rest: Prisma.Decimal;
}

/** What a wedding's invoices, payments and bills come to. */
export interface WeddingMoney {
  /** Every invoice the family has, less what AMPM let go of one that was paid in part. */
  readonly billed: Prisma.Decimal;
  /** What arrived of them, less what was given back. */
  readonly paid: Prisma.Decimal;
  readonly owed: Prisma.Decimal;
  /** What the family was not asked for yet, and AMPM did not let go. */
  readonly unasked: readonly { readonly id: string; readonly name: string }[];
  readonly bills: readonly StandingBill[];
}

const movedFor = (entries: readonly LedgerEntry[], id: string): Prisma.Decimal =>
  movedOn(entries.filter(({ relatedId }) => relatedId === id));

function toStandingBill(row: InvoiceRow, entries: readonly LedgerEntry[]): StandingBill {
  const paid = movedFor(entries, row.id);
  return {
    id: row.id,
    supplier: supplierOf(row),
    number: row.invoiceNumber,
    amount: row.totalAmount,
    rest: stillDue([{ id: row.id, amount: row.totalAmount }], new Map([[row.id, paid]])),
  };
}

/**
 * What a wedding's money comes to, for its final account (D-426): read whole, inside the change that keeps it. The caller
 * has shown that it reaches it, and all of it is RESTRICTED-FINANCE.
 */
@Injectable()
export class WeddingMoneyReads {
  constructor(
    private readonly payments: PaymentReads,
    private readonly invoices: InvoicesRepository,
    private readonly ledger: WeddingLedger,
  ) {}

  async of(projectId: string, tx?: Prisma.TransactionClient): Promise<WeddingMoney> {
    const { milestones, invoices, entries } = await this.payments.rows(projectId, tx);
    const sent = invoices.filter(isTheirs);
    const asked = new Set(sent.map(({ paymentMilestoneId }) => paymentMilestoneId));
    const received = new Map(milestones.map(({ id }) => [id, movedFor(entries, id)]));
    const waived = milestones.filter(({ status }) => status === "waived");
    const letGo = new Set(waived.map(({ id }) => id));
    const owing = sent.map(({ paymentMilestoneId, id, totalAmount }) => {
      const on = paymentMilestoneId ?? id;
      const amount = letGo.has(on)
        ? Prisma.Decimal.min(totalAmount, received.get(on) ?? NOTHING)
        : totalAmount;
      return { id: on, amount };
    });
    return {
      billed: owing.reduce<Prisma.Decimal>((sum, { amount }) => sum.plus(amount), NOTHING),
      paid: movedOn(entries),
      owed: stillDue(owing, received),
      unasked: milestones
        .filter(({ id, status }) => status !== "waived" && !asked.has(id))
        .map(({ id, name }) => ({ id, name })),
      bills: await this.bills(projectId, tx),
    };
  }

  private async bills(projectId: string, tx?: Prisma.TransactionClient): Promise<StandingBill[]> {
    const from = ["received_from_hotel", "received_from_vendor"] as const;
    const rows = (await this.invoices.list(projectId, from, tx)).filter(isTheirs);
    const ids = rows.map(({ id }) => id);
    const entries = await this.ledger.on("invoice", ids, tx);
    return rows.map((row) => toStandingBill(row, entries));
  }
}
