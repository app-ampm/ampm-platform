import { Injectable } from "@nestjs/common";

import type { DaySpan } from "../../calendar/calendar-ask.js";
import { Prisma } from "../../generated/prisma/client.js";
import { InvoiceCosts } from "../budget/costs/invoice-costs.service.js";
import type { LedgerSubject } from "../crm/ledger/wedding-ledger.js";
import { WeddingLedger } from "../crm/ledger/wedding-ledger.js";
import { InvoiceBookRepository, type BookedInvoiceRow } from "./invoice-book.repository.js";

/** An invoice as the books have it: who it is with, what it is for, and what moved on it by now. */
export interface BookedInvoice extends Pick<
  BookedInvoiceRow,
  "direction" | "invoiceNumber" | "issueDate" | "dueDate" | "totalAmount" | "status"
> {
  readonly wedding: { readonly code: string; readonly name: string };
  /** The client, the hotel or the vendor. */
  readonly who: string;
  /** The milestone it asks for, or the budget line it is a cost of; null for one on no line. */
  readonly what: string | null;
  readonly paid: Prisma.Decimal;
}

/** What a payment was for. */
export interface PaidFor {
  readonly what: string | null;
  readonly invoiceNumber: string | null;
  /** The hotel or the vendor that was paid; null for a client's own payment. */
  readonly supplier: string | null;
}

const NOTHING = new Prisma.Decimal(0);

/** The invoices of every wedding and what the money was for, for AMPM's books (D-343). RESTRICTED-FINANCE. */
@Injectable()
export class InvoiceBook {
  constructor(
    private readonly invoices: InvoiceBookRepository,
    private readonly ledger: WeddingLedger,
    private readonly costs: InvoiceCosts,
  ) {}

  async between(days: DaySpan, limit: number): Promise<BookedInvoice[]> {
    const rows = await this.invoices.between(days, limit);
    const received = rows.filter(({ direction }) => direction !== "issued_to_client");
    const billIds = received.map(({ id }) => id);
    const [lines, onBills, onMilestones] = await Promise.all([
      this.costs.linesOf(billIds),
      this.ledger.sums("invoice", billIds),
      this.ledger.sums(
        "payment_milestone",
        rows.flatMap(({ paymentMilestoneId }) => paymentMilestoneId ?? []),
      ),
    ]);
    return rows.map((row) => {
      const { project, hotel, milestone, vendorName, paymentMilestoneId, ...invoice } = row;
      const wedding = { code: project.code, name: project.name };
      if (row.direction !== "issued_to_client") {
        const who = hotel?.name ?? vendorName ?? "";
        const what = lines.get(row.id)?.title ?? null;
        return { ...invoice, wedding, who, what, paid: onBills.get(row.id) ?? NOTHING };
      }
      // What the client paid is on the milestone, so it counts for the invoice that stands and not for one before it.
      const isStanding = row.status !== "cancelled" && paymentMilestoneId !== null;
      const paid = (isStanding ? onMilestones.get(paymentMilestoneId) : undefined) ?? NOTHING;
      return {
        ...invoice,
        wedding,
        who: project.account.name,
        what: milestone?.name ?? null,
        paid,
      };
    });
  }

  /** What each of these was, by its id: a milestone the money came in for, or an invoice AMPM paid. */
  async named(
    ids: Readonly<Record<LedgerSubject, readonly string[]>>,
  ): Promise<Map<string, PaidFor>> {
    const [milestones, bills, lines] = await Promise.all([
      this.invoices.milestones(ids.payment_milestone),
      this.invoices.bills(ids.invoice),
      this.costs.linesOf(ids.invoice),
    ]);
    return new Map<string, PaidFor>([
      ...milestones.map(({ id, name, invoices }) => {
        const invoiceNumber = invoices[0]?.invoiceNumber ?? null;
        return [id, { what: name, invoiceNumber, supplier: null }] as const;
      }),
      ...bills.map(({ id, invoiceNumber, hotel, vendorName }) => {
        const what = lines.get(id)?.title ?? null;
        return [id, { what, invoiceNumber, supplier: hotel?.name ?? vendorName }] as const;
      }),
    ]);
  }
}
