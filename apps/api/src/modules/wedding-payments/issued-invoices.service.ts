import { Injectable } from "@nestjs/common";
import {
  errors,
  INVOICE_DAYS_MESSAGE,
  type IssuedInvoiceRequest,
  type IssuedInvoiceUpdateRequest,
  type WeddingPayments,
} from "@ampm/core";

import { changesOf, isChanged } from "../../common/changes.js";
import { moneyToDecimalString } from "../../common/money.js";
import type { Access } from "../../common/request-context.js";
import { isoDay } from "../../db/stored-times.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { InvoicesRepository, type InvoiceRow, type InvoiceTerms } from "./invoices.repository.js";
import { MilestoneStanding } from "./milestone-standing.service.js";
import { MilestonesRepository } from "./milestones.repository.js";
import type { MilestoneAt } from "./milestones.service.js";
import { PaymentNotices } from "./payment-notices.js";
import { PaymentReads } from "./payment-reads.service.js";
import { PaymentWrites, type HeldPayments } from "./payment-writes.service.js";

/** One invoice of one wedding. */
export interface InvoiceAt {
  readonly projectId: string;
  readonly invoiceId: string;
}

/** The most invoices one wedding keeps, those that were cancelled included. */
const MAX_ISSUED_INVOICES = 200;

const SENT = "The family has this invoice, so it stays as it is. Cancel it and write another.";
const CANCELLED = "This invoice was cancelled";
const NOT_TO_CANCEL = "Some of it was paid. Take the payments off first, or give the money back.";

interface InvoiceChange {
  readonly before: object;
  readonly after: Parameters<InvoicesRepository["update"]>[1];
}

/** What is printed on one, as a request writes it. */
export const toTerms = ({
  number,
  amount,
  ...rest
}: IssuedInvoiceUpdateRequest): Partial<InvoiceTerms> => ({
  ...rest,
  ...(number === undefined ? {} : { invoiceNumber: number }),
  ...(amount === undefined ? {} : { totalAmount: moneyToDecimalString(amount) }),
});

/** The same as a stored one would be written. */
export const termsOf = (row: InvoiceRow): InvoiceTerms => ({
  invoiceNumber: row.invoiceNumber,
  issueDate: isoDay(row.issueDate),
  dueDate: isoDay(row.dueDate),
  totalAmount: row.totalAmount.toFixed(2),
  internalNotes: row.internalNotes,
});

/** Refuses an invoice that would be due before its own date, whichever of the two days was changed. */
export function assertDaysInOrder({ issueDate, dueDate }: InvoiceTerms): void {
  if (dueDate >= issueDate) return;
  throw errors.validation([{ path: "dueDate", message: INVOICE_DAYS_MESSAGE }]);
}

/**
 * AMPM's own invoices for a wedding (TW-81, D-325). They are made in the accounts software, which is where the GST
 * is worked out (Q16); here each is written down against its milestone, given its PDF, and sent. From then on the
 * milestone asks for what the invoice does, and the family can pay it. One whose money came first stays paid, and its
 * family is told that there is nothing to pay (D-484).
 */
@Injectable()
export class IssuedInvoices {
  constructor(
    private readonly writes: PaymentWrites,
    private readonly reads: PaymentReads,
    private readonly standing: MilestoneStanding,
    private readonly invoices: InvoicesRepository,
    private readonly milestones: MilestonesRepository,
    private readonly notices: PaymentNotices,
  ) {}

  write(
    principal: Principal,
    access: Access,
    { projectId, milestoneId }: MilestoneAt,
    { number, amount, ...rest }: IssuedInvoiceRequest,
  ): Promise<WeddingPayments> {
    return this.writes.on(principal, access, projectId, async (held) => {
      const { milestone, invoice } = await this.standing.now(held, milestoneId);
      if (milestone.status === "waived") throw errors.conflict("AMPM let this milestone go");
      if (invoice) throw errors.conflict("This milestone has an invoice. Cancel that one first.");
      await this.assertRoom(held);
      const terms = {
        ...rest,
        invoiceNumber: number,
        totalAmount: moneyToDecimalString(amount),
      };
      const row = {
        ...terms,
        projectId,
        direction: "issued_to_client",
        paymentMilestoneId: milestoneId,
        hotelId: null,
        vendorAssignmentId: null,
        vendorName: null,
        status: "draft",
      } as const;
      const id = await this.invoices.create(row, staffId(principal), held.tx);
      const after = { paymentMilestoneId: milestoneId, ...terms };
      await this.writes.record(held, "invoice", { action: "create", entityId: id, after });
      return this.reads.after(held);
    });
  }

  update(
    principal: Principal,
    access: Access,
    at: InvoiceAt,
    request: IssuedInvoiceUpdateRequest,
  ): Promise<WeddingPayments> {
    return this.writes.on(principal, access, at.projectId, async (held) => {
      const { row } = await this.require(held, at.invoiceId);
      if (row.status === "cancelled") throw errors.conflict(CANCELLED);
      const stored = termsOf(row);
      const changes = changesOf<Partial<InvoiceTerms>>(stored, toTerms(request));
      const isPrinted = Object.keys(changes.after).some((field) => field !== "internalNotes");
      if (isPrinted && row.status !== "draft") throw errors.conflict(SENT);
      if (isChanged(changes)) {
        assertDaysInOrder({ ...stored, ...changes.after });
        await this.patch(held, principal, row, changes);
      }
      return this.reads.after(held);
    });
  }

  /** Sends one to the family: the milestone asks for what it does from now on, and they hear of it. */
  async send(principal: Principal, access: Access, at: InvoiceAt): Promise<WeddingPayments> {
    const actorId = staffId(principal);
    const sent = await this.writes.on(principal, access, at.projectId, async (held) => {
      const { row, milestoneId } = await this.require(held, at.invoiceId);
      const refusal = row.status === "cancelled" ? CANCELLED : "The family has this invoice";
      if (row.status !== "draft") throw errors.conflict(refusal);
      const move = { entity: "invoice", from: row.status, to: "issued", refusal } as const;
      this.writes.assertMove(principal, held, move);
      if (row.documentId === null) throw errors.conflict("Attach the invoice’s PDF, then send it");
      const after = { status: "issued", sentAt: new Date() } as const;
      const changes = { before: { status: row.status }, after };
      await this.patch(held, principal, row, changes, "share");
      await this.ask(held, milestoneId, termsOf(row), actorId);
      const { status } = await this.standing.settle(held, milestoneId, actorId);
      return { view: await this.reads.after(held), milestoneId, isPaid: status === "paid" };
    });
    await this.notices.invoiceSent(at.projectId, sent.milestoneId, sent.isPaid);
    return sent.view;
  }

  cancel(
    principal: Principal,
    access: Access,
    at: InvoiceAt,
    cancelReason: string,
  ): Promise<WeddingPayments> {
    return this.writes.on(principal, access, at.projectId, async (held) => {
      const { row, milestoneId } = await this.require(held, at.invoiceId);
      const refusal = row.status === "cancelled" ? CANCELLED : NOT_TO_CANCEL;
      const move = { entity: "invoice", from: row.status, to: "cancelled", refusal } as const;
      this.writes.assertMove(principal, held, move);
      const after = { status: "cancelled", cancelReason } as const;
      await this.patch(held, principal, row, { before: { status: row.status }, after });
      await this.standing.settle(held, milestoneId, staffId(principal));
      return this.reads.after(held);
    });
  }

  private async require(
    { wedding, tx }: HeldPayments,
    id: string,
  ): Promise<{ readonly row: InvoiceRow; readonly milestoneId: string }> {
    const row = await this.invoices.find(wedding.id, id, ["issued_to_client"], tx);
    if (!row?.paymentMilestoneId) throw errors.notFound();
    return { row, milestoneId: row.paymentMilestoneId };
  }

  private async assertRoom({ wedding, tx }: HeldPayments): Promise<void> {
    const own = { projectId: wedding.id, direction: "issued_to_client" } as const;
    if ((await this.invoices.count(own, tx)) < MAX_ISSUED_INVOICES) return;
    throw errors.conflict(`A wedding holds ${MAX_ISSUED_INVOICES} invoices at most`);
  }

  /** The milestone asks for what its invoice does, and by the same day. */
  private async ask(
    held: HeldPayments,
    entityId: string,
    { totalAmount: amount, dueDate }: InvoiceTerms,
    actorId: string,
  ): Promise<void> {
    const after = { amount, dueDate };
    await this.milestones.update(entityId, after, actorId, held.tx);
    await this.writes.record(held, "payment_milestone", { action: "update", entityId, after });
  }

  private async patch(
    held: HeldPayments,
    principal: Principal,
    { id: entityId }: InvoiceRow,
    changes: InvoiceChange,
    action: "update" | "share" = "update",
  ): Promise<void> {
    await this.invoices.update(entityId, changes.after, staffId(principal), held.tx);
    await this.writes.record(held, "invoice", { action, entityId, ...changes });
  }
}
