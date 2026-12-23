import { Injectable } from "@nestjs/common";

import { Prisma } from "../../generated/prisma/client.js";
import { WeddingLedger } from "../crm/ledger/wedding-ledger.js";
import { InvoicesRepository } from "./invoices.repository.js";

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
}
