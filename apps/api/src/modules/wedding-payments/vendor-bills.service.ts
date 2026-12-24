import { Injectable } from "@nestjs/common";
import { indiaDate, type VendorPaymentStanding } from "@ampm/core";

import { Prisma } from "../../generated/prisma/client.js";
import { WeddingLedger } from "../crm/ledger/wedding-ledger.js";
import { InvoicesRepository, type VendorBillRow } from "./invoices.repository.js";

/** What AMPM paid the vendors of its weddings, for the vendor's own page (TW-61, D-335). RESTRICTED-FINANCE. */
@Injectable()
export class VendorBills {
  constructor(
    private readonly invoices: InvoicesRepository,
    private readonly ledger: WeddingLedger,
  ) {}

  /** What was paid of each of these vendors' invoices; one nothing was paid to is not in the answer. */
  async paid(optionIds: readonly string[]): Promise<ReadonlyMap<string, Prisma.Decimal>> {
    const invoices = await this.invoices.ofVendors(optionIds);
    const sums = await this.ledger.sums(
      "invoice",
      invoices.map(({ id }) => id),
    );
    const paid = new Map<string, Prisma.Decimal>();
    for (const { id, vendorAssignmentId } of invoices) {
      const sum = sums.get(id);
      if (sum === undefined || vendorAssignmentId === null) continue;
      paid.set(vendorAssignmentId, sum.plus(paid.get(vendorAssignmentId) ?? 0));
    }
    return paid;
  }

  /**
   * Where AMPM stands with each of these vendors' bills, in a word and with no amount: whoever may run the report on
   * vendors reads it (TW-83, D-342). One that sent none is not in the answer.
   */
  async standings(
    optionIds: readonly string[],
    now: Date,
  ): Promise<ReadonlyMap<string, VendorPaymentStanding>> {
    const bills = new Map<string, VendorBillRow[]>();
    for (const bill of await this.invoices.owedToVendors(optionIds)) {
      const id = bill.vendorAssignmentId;
      if (id !== null) bills.set(id, [...(bills.get(id) ?? []), bill]);
    }
    return new Map([...bills].map(([id, theirs]) => [id, billsStanding(theirs, indiaDate(now))]));
  }
}

/** One bill past its day is what matters first; then whether anything of them was paid. */
function billsStanding(bills: readonly VendorBillRow[], today: Date): VendorPaymentStanding {
  const owed = bills.filter(({ status }) => status !== "paid");
  if (owed.length === 0) return "paid";
  if (owed.some(({ dueDate }) => dueDate < today)) return "late";
  const isStarted = owed.length < bills.length || owed.some(({ status }) => status !== "issued");
  return isStarted ? "part_paid" : "to_pay";
}
