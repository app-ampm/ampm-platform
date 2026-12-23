import { Injectable } from "@nestjs/common";
import { canMilestones } from "@ampm/policy";

import { toClientMoney } from "../../common/money.js";
import { isoDay } from "../../db/stored-times.js";
import type { InvoiceDirection } from "../../generated/prisma/client.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import type { WeddingPaper, WeddingPaperSource } from "../documents/wedding-papers.js";
import { billsWithin } from "./bills.service.js";
import { isTheirs } from "./family-payments.view.js";
import { InvoicesRepository, type InvoiceRow } from "./invoices.repository.js";

const ISSUED = "issued_to_client";

function toPaper(row: InvoiceRow): WeddingPaper[] {
  if (row.documentId === null || row.status === "cancelled") return [];
  const isOurs = row.direction === ISSUED;
  return [
    {
      documentId: row.documentId,
      owner: { ownerType: "invoice", ownerId: row.id },
      source: isOurs ? "invoice" : "bill",
      about: row.hotel?.name ?? row.vendorName,
      isWithFamily: isOurs && isTheirs(row),
      // What a supplier asked never leaves the record it is on.
      asks: isOurs
        ? {
            amount: toClientMoney(row.totalAmount),
            dueDate: isoDay(row.dueDate),
            isPaid: row.status === "paid",
          }
        : null,
    },
  ];
}

/** The PDFs of a wedding's invoices, AMPM's own and its suppliers', for the list of its files (D-339). */
@Injectable()
export class InvoicePapers implements WeddingPaperSource {
  constructor(private readonly invoices: InvoicesRepository) {}

  async forTeam(principal: Principal, projectId: string): Promise<readonly WeddingPaper[]> {
    const directions: InvoiceDirection[] = billsWithin(principal, "read", projectId);
    if (canMilestones(toPolicyPrincipal(principal), "read", projectId)) directions.push(ISSUED);
    return (await this.invoices.list(projectId, directions)).flatMap(toPaper);
  }

  async forFamily(projectId: string): Promise<readonly WeddingPaper[]> {
    const rows = await this.invoices.list(projectId, [ISSUED]);
    return rows.filter(isTheirs).flatMap(toPaper);
  }
}
