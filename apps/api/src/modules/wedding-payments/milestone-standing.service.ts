import { Injectable } from "@nestjs/common";
import { errors, type MilestoneStatus } from "@ampm/core";

import { WeddingLedger, type LedgerEntry } from "../crm/ledger/wedding-ledger.js";
import { InvoicesRepository, type InvoiceRow } from "./invoices.repository.js";
import { MilestonesRepository, type MilestoneRow } from "./milestones.repository.js";
import { invoiceStanding, milestoneStanding, movedOn } from "./payment-standing.js";
import { PaymentWrites, type HeldPayments } from "./payment-writes.service.js";

/** One milestone with everything on it, as it stands inside a change. */
export interface MilestoneNow {
  readonly milestone: MilestoneRow;
  /** The invoice that stands for it, a draft included. */
  readonly invoice: InvoiceRow | null;
  readonly entries: readonly LedgerEntry[];
}

/** Where a milestone came to stand. */
export interface SettledMilestone {
  readonly status: MilestoneStatus;
  /** Whether it was this change that paid it. */
  readonly isNowPaid: boolean;
}

/**
 * Where a milestone and its invoice stand, worked out from what was paid each time any of it changes (D-325):
 * nobody marks one paid by hand, so the status and the money can never disagree.
 */
@Injectable()
export class MilestoneStanding {
  constructor(
    private readonly writes: PaymentWrites,
    private readonly milestones: MilestonesRepository,
    private readonly invoices: InvoicesRepository,
    private readonly ledger: WeddingLedger,
  ) {}

  /** The milestone, or the 404 of one that is not there. */
  async now({ wedding, tx }: HeldPayments, id: string): Promise<MilestoneNow> {
    const milestone = await this.milestones.find(wedding.id, id, tx);
    if (!milestone) throw errors.notFound();
    const invoice = await this.invoices.standingFor(id, tx);
    const entries = await this.ledger.on("payment_milestone", [id], tx);
    return { milestone, invoice, entries };
  }

  /** Moves both to where the money puts them, and says where that is. */
  async settle(held: HeldPayments, id: string, actorId: string): Promise<SettledMilestone> {
    const { milestone, invoice, entries } = await this.now(held, id);
    const received = movedOn(entries);
    const sent = invoice !== null && invoice.status !== "draft" ? invoice : null;
    if (sent) {
      const status = invoiceStanding(sent.totalAmount, received);
      if (status !== sent.status) {
        await this.invoices.update(sent.id, { status }, actorId, held.tx);
        const change = { before: { status: sent.status }, after: { status } };
        await this.writes.record(held, "invoice", {
          action: "update",
          entityId: sent.id,
          ...change,
        });
      }
    }
    const status = milestoneStanding(milestone, received, sent !== null);
    if (status === milestone.status) return { status, isNowPaid: false };
    await this.milestones.update(id, { status }, actorId, held.tx);
    const change = { before: { status: milestone.status }, after: { status } };
    await this.writes.record(held, "payment_milestone", {
      action: "update",
      entityId: id,
      ...change,
    });
    return { status, isNowPaid: status === "paid" };
  }
}
