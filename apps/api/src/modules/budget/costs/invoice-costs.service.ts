import { Injectable } from "@nestjs/common";
import { errors, MAX_COST_ENTRIES, type BudgetSide } from "@ampm/core";

import { changesOf, isChanged } from "../../../common/changes.js";
import { isoDay } from "../../../db/stored-times.js";
import { AuditService, type AuditInput } from "../../../policy/audit.service.js";
import { BudgetLinesRepository } from "../budget-lines.repository.js";
import type { HeldBudget } from "../budget-writes.service.js";
import {
  CostEntriesRepository,
  type CostEntryData,
  type InvoiceCostRow,
} from "./cost-entries.repository.js";

/** A supplier's invoice as a cost of one line of the budget. */
export interface InvoiceCost extends CostEntryData {
  readonly lineId: string;
  /** Whom it is from: only a line bought from that side can carry it. */
  readonly side: BudgetSide;
}

const asStored = ({ budgetLineId, description, amount, incurredAt }: InvoiceCostRow) => ({
  budgetLineId,
  description,
  amount: amount.toFixed(2),
  incurredAt: isoDay(incurredAt),
});

/**
 * What a hotel's or a vendor's invoice costs a line of the budget (D-325): one cost that follows its invoice, so
 * nobody writes the same money down twice. The payments module keeps it, inside the change of the invoice, having
 * decided who may; a wedding that is closed takes it too, since a last bill can come after the day.
 */
@Injectable()
export class InvoiceCosts {
  constructor(
    private readonly entries: CostEntriesRepository,
    private readonly lines: BudgetLinesRepository,
    private readonly audit: AuditService,
  ) {}

  /** The line each of these invoices is on; one that is on none, or on one that was taken off, is not in the answer. */
  async linesOf(
    invoiceIds: readonly string[],
    tx?: HeldBudget["tx"],
  ): Promise<ReadonlyMap<string, Omit<InvoiceCostRow["line"], "deletedAt">>> {
    const rows = await this.entries.fromInvoices(invoiceIds, tx);
    return new Map(
      rows.flatMap(({ invoiceId, line: { deletedAt, ...line } }) =>
        invoiceId && deletedAt === null ? [[invoiceId, line]] : [],
      ),
    );
  }

  /** Makes this the cost of the invoice: a new one, the same one put right or moved to another line, or none. */
  async keep(
    held: HeldBudget,
    invoiceId: string,
    cost: InvoiceCost | null,
    actorId: string,
  ): Promise<void> {
    const [stored] = await this.entries.fromInvoices([invoiceId], held.tx);
    if (cost === null) {
      if (stored) await this.drop(held, stored, actorId);
      return;
    }
    const { lineId, side, ...data } = cost;
    if (stored?.budgetLineId !== lineId) await this.assertLine(held, lineId, side);
    if (!stored) {
      const on = { projectId: held.projectId, budgetLineId: lineId, createdBy: actorId, invoiceId };
      const id = await this.entries.create(data, on, held.tx);
      const after = { budgetLineId: lineId, invoiceId, ...data };
      return this.record(held, { action: "create", entityId: id, after });
    }
    const changes = changesOf(asStored(stored), { budgetLineId: lineId, ...data });
    if (!isChanged(changes)) return;
    await this.entries.update(stored.id, changes.after, actorId, held.tx);
    await this.record(held, { action: "update", entityId: stored.id, ...changes });
  }

  private async drop(held: HeldBudget, stored: InvoiceCostRow, actorId: string): Promise<void> {
    await this.entries.update(stored.id, { deletedAt: new Date() }, actorId, held.tx);
    const before = asStored(stored);
    await this.record(held, { action: "delete", entityId: stored.id, before });
  }

  private async assertLine(
    { projectId, tx }: HeldBudget,
    lineId: string,
    side: BudgetSide,
  ): Promise<void> {
    const line = await this.lines.find(projectId, lineId, { all: false, sides: [side] }, tx);
    if (!line) {
      const message = "Choose a line of the budget bought from that side";
      throw errors.validation([{ path: "lineId", message }]);
    }
    if ((await this.entries.count(lineId, tx)) < MAX_COST_ENTRIES) return;
    throw errors.conflict(`A line holds ${MAX_COST_ENTRIES} costs at most`);
  }

  /** Every change of a cost is audited, with its wedding (permission-matrix §9). */
  private async record(
    { projectId, tx }: HeldBudget,
    event: Omit<AuditInput, "entityType" | "projectId">,
  ): Promise<void> {
    await this.audit.record({ entityType: "cost_entry", projectId, ...event }, tx);
  }
}
