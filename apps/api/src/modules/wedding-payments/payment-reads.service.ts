import { Injectable } from "@nestjs/common";
import { errors, type WeddingPayments } from "@ampm/core";
import { canMilestones } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingLedger } from "../crm/ledger/wedding-ledger.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { InvoicesRepository } from "./invoices.repository.js";
import { MilestonesRepository } from "./milestones.repository.js";
import type { HeldPayments } from "./payment-writes.service.js";
import { toWeddingPayments, type WeddingPaymentRows } from "./wedding-payments.view.js";

/** What a wedding's client pays, read whole (TW-81, TW-82, D-325): the rows for the family's answer too. */
@Injectable()
export class PaymentReads {
  constructor(
    private readonly records: WeddingRecords,
    private readonly milestones: MilestonesRepository,
    private readonly invoices: InvoicesRepository,
    private readonly ledger: WeddingLedger,
  ) {}

  async read(principal: Principal, access: Access, projectId: string): Promise<WeddingPayments> {
    const { code } = await this.records.require(principal, access, projectId);
    if (!canMilestones(toPolicyPrincipal(principal), "read", projectId)) throw errors.notFound();
    return toWeddingPayments(code, await this.rows(projectId));
  }

  /** The same as a change leaves it, which answers every one of them. */
  async after({ wedding, tx }: HeldPayments): Promise<WeddingPayments> {
    return toWeddingPayments(wedding.code, await this.rows(wedding.id, tx));
  }

  async rows(projectId: string, tx?: Prisma.TransactionClient): Promise<WeddingPaymentRows> {
    const milestones = await this.milestones.on(projectId, tx);
    const invoices = await this.invoices.list(projectId, ["issued_to_client"], tx);
    const ids = milestones.map(({ id }) => id);
    const entries = await this.ledger.on("payment_milestone", ids, tx);
    return { milestones, invoices, entries };
  }
}
