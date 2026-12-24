import { Injectable } from "@nestjs/common";
import { errors, type PaymentEntryRequest, type WeddingBillList } from "@ampm/core";
import { canPayOut } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingLedger } from "../crm/ledger/wedding-ledger.js";
import { BillsService } from "./bills.service.js";
import { InvoicesRepository, type InvoiceRow } from "./invoices.repository.js";
import type { InvoiceAt } from "./issued-invoices.service.js";
import { assertNewEntry, assertPaid, toWrite } from "./milestone-payments.service.js";
import { invoiceStanding, movedOn } from "./payment-standing.js";
import { PaymentWrites, type HeldPayments } from "./payment-writes.service.js";

/**
 * What AMPM paid a hotel or a vendor on a bill (TW-81, D-325): Finance and the Super Admin write it down, or take it
 * off again, and the bill moves with it. None of it is ever marked for a client (AC-36.6).
 */
@Injectable()
export class BillPayments {
  constructor(
    private readonly writes: PaymentWrites,
    private readonly bills: BillsService,
    private readonly invoices: InvoicesRepository,
    private readonly ledger: WeddingLedger,
  ) {}

  add(
    principal: Principal,
    access: Access,
    { projectId, invoiceId }: InvoiceAt,
    request: PaymentEntryRequest,
  ): Promise<WeddingBillList> {
    assertPaid(request.paidOn);
    const actorId = staffId(principal);
    return this.on(principal, access, { projectId, invoiceId }, async (held, bill) => {
      if (bill.status === "cancelled") throw errors.conflict("This invoice was cancelled");
      assertNewEntry(await this.ledger.on("invoice", [bill.id], held.tx), request.reference);
      const { accountId } = held.wedding;
      const on = { accountId, projectId, subjectId: bill.id, actorId, hotelId: bill.hotelId };
      const entry = toWrite(request);
      const id = await this.ledger.payOut(entry, on, held.tx);
      const after = { invoiceId: bill.id, ...entry };
      await this.writes.record(held, "payment", { action: "create", entityId: id, after });
    });
  }

  takeOff(
    principal: Principal,
    access: Access,
    at: InvoiceAt & { readonly paymentId: string },
  ): Promise<WeddingBillList> {
    return this.on(principal, access, at, async (held, bill) => {
      const entry = await this.ledger.find(at.projectId, at.paymentId, held.tx);
      if (entry?.relatedId !== bill.id) throw errors.notFound();
      await this.ledger.takeOff(entry.id, staffId(principal), held.tx);
      const { amount, reference } = entry;
      const before = { invoiceId: bill.id, amount: amount.toFixed(2), reference };
      const event = { action: "delete", entityId: entry.id, before } as const;
      await this.writes.record(held, "payment", event);
    });
  }

  /** Changes what was paid on one bill, and moves the bill to where the money then puts it. */
  private on(
    principal: Principal,
    access: Access,
    { projectId, invoiceId }: InvoiceAt,
    change: (held: HeldPayments, bill: InvoiceRow) => Promise<void>,
  ): Promise<WeddingBillList> {
    return this.writes.on(principal, access, projectId, async (held) => {
      if (!canPayOut(toPolicyPrincipal(principal), projectId)) throw errors.forbidden();
      const bill = await this.bills.require(principal, held, "read", invoiceId);
      await change(held, bill);
      await this.settle(held, bill, staffId(principal));
      return this.bills.read(principal, projectId, held);
    });
  }

  private async settle(held: HeldPayments, bill: InvoiceRow, actorId: string): Promise<void> {
    const paid = movedOn(await this.ledger.on("invoice", [bill.id], held.tx));
    const status = invoiceStanding(bill.totalAmount, paid);
    if (status === bill.status) return;
    await this.invoices.update(bill.id, { status }, actorId, held.tx);
    const change = { before: { status: bill.status }, after: { status } };
    const event = { action: "update", entityId: bill.id, ...change } as const;
    await this.writes.record(held, "invoice", event);
  }
}
