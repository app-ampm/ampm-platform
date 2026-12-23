import { Injectable } from "@nestjs/common";
import {
  errors,
  MAX_WEDDING_BILLS,
  type ContractSupplier,
  type WeddingBillList,
  type WeddingBillRequest,
  type WeddingBillUpdateRequest,
} from "@ampm/core";
import { billReach, type BillAction } from "@ampm/policy";

import { changesOf, isChanged } from "../../common/changes.js";
import { moneyToDecimalString } from "../../common/money.js";
import type { Access } from "../../common/request-context.js";
import type { InvoiceDirection } from "../../generated/prisma/client.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { InvoiceCosts } from "../budget/costs/invoice-costs.service.js";
import { WeddingLedger } from "../crm/ledger/wedding-ledger.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { sideOfBill, supplierOf, toBillList } from "./bill.view.js";
import {
  InvoicesRepository,
  receivedFrom,
  type InvoiceData,
  type InvoiceRow,
} from "./invoices.repository.js";
import { assertDaysInOrder, termsOf, toTerms, type InvoiceAt } from "./issued-invoices.service.js";
import { assertDayCame, PaymentWrites, type HeldPayments } from "./payment-writes.service.js";

const CANCELLED = "This invoice was cancelled";
const PAID_ON = "Some of it is paid, so what is printed on it stays as it is";

const supplierColumns = (supplier: ContractSupplier) =>
  supplier.party === "hotel"
    ? { hotelId: supplier.hotelId, vendorName: null }
    : { hotelId: null, vendorName: supplier.name };

const assertCame = (issueDate: string | undefined): void =>
  assertDayCame(issueDate, "issueDate", "An invoice can’t be from a day still to come");

/** The bills this person may do this with, as their directions name them. */
export const billsWithin = (
  principal: Principal,
  action: BillAction,
  projectId: string,
): InvoiceDirection[] =>
  billReach(toPolicyPrincipal(principal), action, projectId).map(receivedFrom);

/**
 * What hotels and vendors ask AMPM to pay for a wedding (TW-81, GP-17, D-325), RESTRICTED-FINANCE throughout. The
 * hotel and vendor teams write their own side's down; Finance and the Super Admin put them right, pay them
 * (`BillPayments`) and cancel them (permission-matrix §5.7). One on a line of the budget is also what was spent on
 * that line. Every change answers with the bills the person reads, as it leaves them.
 */
@Injectable()
export class BillsService {
  constructor(
    private readonly records: WeddingRecords,
    private readonly writes: PaymentWrites,
    private readonly invoices: InvoicesRepository,
    private readonly ledger: WeddingLedger,
    private readonly costs: InvoiceCosts,
  ) {}

  async list(principal: Principal, access: Access, projectId: string): Promise<WeddingBillList> {
    await this.records.require(principal, access, projectId);
    return this.read(principal, projectId);
  }

  create(
    principal: Principal,
    access: Access,
    projectId: string,
    { supplier, lineId, cost, number: invoiceNumber, ...printed }: WeddingBillRequest,
  ): Promise<WeddingBillList> {
    assertCame(printed.issueDate);
    const direction = receivedFrom(supplier.party);
    if (!billsWithin(principal, "create", projectId).includes(direction)) {
      throw errors.forbidden("You can only write down invoices from the side you look after");
    }
    return this.writes.on(principal, access, projectId, async (held) => {
      await this.assertRoom(held);
      if (supplier.party === "hotel") await this.assertHotel(held, supplier.hotelId);
      const terms = { ...printed, invoiceNumber, totalAmount: moneyToDecimalString(cost) };
      const data = { ...terms, ...supplierColumns(supplier) };
      const place = { projectId, direction, paymentMilestoneId: null, status: "issued" } as const;
      const id = await this.invoices.create({ ...data, ...place }, staffId(principal), held.tx);
      const after = { direction, ...data };
      await this.writes.record(held, "invoice", { action: "create", entityId: id, after });
      await this.follow(held, id, lineId, staffId(principal));
      return this.read(principal, projectId, held);
    });
  }

  update(
    principal: Principal,
    access: Access,
    { projectId, invoiceId }: InvoiceAt,
    { supplier, lineId, cost, ...printed }: WeddingBillUpdateRequest,
  ): Promise<WeddingBillList> {
    assertCame(printed.issueDate);
    return this.writes.on(principal, access, projectId, async (held) => {
      const row = await this.require(principal, held, "update", invoiceId);
      if (row.status === "cancelled") throw errors.conflict(CANCELLED);
      if (supplier && supplier.party !== sideOfBill(row)) {
        throw errors.conflict("An invoice stays with the side it came from");
      }
      const stored: InvoiceData = {
        ...termsOf(row),
        hotelId: row.hotelId,
        vendorName: row.vendorName,
      };
      const changes = changesOf<Partial<InvoiceData>>(stored, {
        ...toTerms({ ...printed, amount: cost }),
        ...(supplier ? supplierColumns(supplier) : {}),
      });
      const isPrinted = Object.keys(changes.after).some((field) => field !== "internalNotes");
      if (isPrinted && row.status !== "issued") throw errors.conflict(PAID_ON);
      assertDaysInOrder({ ...stored, ...changes.after });
      if (changes.after.hotelId) await this.assertHotel(held, changes.after.hotelId);
      if (isChanged(changes)) {
        await this.invoices.update(invoiceId, changes.after, staffId(principal), held.tx);
        const event = { action: "update", entityId: invoiceId, ...changes } as const;
        await this.writes.record(held, "invoice", event);
      }
      const on = lineId === undefined ? await this.lineOf(held, invoiceId) : lineId;
      await this.follow(held, invoiceId, on, staffId(principal));
      return this.read(principal, projectId, held);
    });
  }

  /** Cancels one nothing was paid on, and takes it off the line it was on. */
  cancel(
    principal: Principal,
    access: Access,
    { projectId, invoiceId }: InvoiceAt,
    cancelReason: string,
  ): Promise<WeddingBillList> {
    return this.writes.on(principal, access, projectId, async (held) => {
      const { status } = await this.require(principal, held, "update", invoiceId);
      const refusal =
        status === "cancelled" ? CANCELLED : "Some of it is paid. Take the payments off first.";
      const move = { entity: "invoice", from: status, to: "cancelled", refusal } as const;
      this.writes.assertMove(principal, held, move);
      const after = { status: "cancelled", cancelReason } as const;
      await this.invoices.update(invoiceId, after, staffId(principal), held.tx);
      const event = { action: "update", entityId: invoiceId, before: { status }, after } as const;
      await this.writes.record(held, "invoice", event);
      await this.follow(held, invoiceId, null, staffId(principal));
      return this.read(principal, projectId, held);
    });
  }

  /** One the person may do this with; the 404 of one that is not there otherwise. */
  async require(
    principal: Principal,
    { wedding, tx }: HeldPayments,
    action: BillAction,
    id: string,
  ): Promise<InvoiceRow> {
    const within = billsWithin(principal, action, wedding.id);
    const row = await this.invoices.find(wedding.id, id, within, tx);
    if (!row) throw errors.notFound();
    return row;
  }

  /** The wedding's bills on the sides this person reads. */
  async read(
    principal: Principal,
    projectId: string,
    held?: HeldPayments,
  ): Promise<WeddingBillList> {
    const directions = billsWithin(principal, "read", projectId);
    const rows = await this.invoices.list(projectId, directions, held?.tx);
    const ids = rows.map(({ id }) => id);
    const lines = await this.costs.linesOf(ids, held?.tx);
    const entries = await this.ledger.on("invoice", ids, held?.tx);
    return toBillList(rows, { lines, entries });
  }

  /** The bill as a cost of this line of the budget, or of none. */
  private async follow(
    { wedding, tx }: HeldPayments,
    invoiceId: string,
    lineId: string | null,
    actorId: string,
  ): Promise<void> {
    const on = { projectId: wedding.id, tx };
    if (lineId === null) return this.costs.keep(on, invoiceId, null, actorId);
    const received = ["received_from_hotel", "received_from_vendor"] as const;
    const bill = await this.invoices.find(wedding.id, invoiceId, received, tx);
    if (!bill) throw errors.notFound();
    const { invoiceNumber, totalAmount: amount, issueDate: incurredAt } = termsOf(bill);
    const description = `Invoice ${invoiceNumber} from ${supplierOf(bill)}`;
    const cost = { lineId, side: sideOfBill(bill), description, amount, incurredAt } as const;
    await this.costs.keep(on, invoiceId, cost, actorId);
  }

  private async lineOf({ tx }: HeldPayments, invoiceId: string): Promise<string | null> {
    return (await this.costs.linesOf([invoiceId], tx)).get(invoiceId)?.id ?? null;
  }

  private async assertRoom({ wedding, tx }: HeldPayments): Promise<void> {
    const received = { projectId: wedding.id, direction: { not: "issued_to_client" } } as const;
    if ((await this.invoices.count(received, tx)) < MAX_WEDDING_BILLS) return;
    throw errors.conflict(`A wedding holds ${MAX_WEDDING_BILLS} invoices at most`);
  }

  private async assertHotel({ wedding, tx }: HeldPayments, hotelId: string): Promise<void> {
    if (await this.records.hasHotel(wedding.id, hotelId, tx)) return;
    const message = "Choose one of this wedding’s hotels";
    throw errors.validation([{ path: "supplier.hotelId", message }]);
  }
}
