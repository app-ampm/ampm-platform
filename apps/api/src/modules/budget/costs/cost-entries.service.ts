import { Injectable } from "@nestjs/common";
import {
  errors,
  indiaDay,
  MAX_COST_ENTRIES,
  type CostEntryCreateRequest,
  type CostEntryList,
  type CostEntryUpdateRequest,
} from "@ampm/core";
import { costEntryReach, type CostEntryAction } from "@ampm/policy";

import { changesOf, isChanged } from "../../../common/changes.js";
import { moneyToDecimalString, toInternalMoney } from "../../../common/money.js";
import type { Access } from "../../../common/request-context.js";
import { isoDay } from "../../../db/stored-times.js";
import { AuditService, type AuditInput } from "../../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../../policy/principal.types.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { BudgetLinesRepository } from "../budget-lines.repository.js";
import { sumOfCosts } from "../budget-lines.view.js";
import type { LineOnWedding } from "../budget-reads.service.js";
import { BudgetWrites, type HeldBudget } from "../budget-writes.service.js";
import {
  CostEntriesRepository,
  type CostEntryData,
  type CostEntryRow,
} from "./cost-entries.repository.js";

/** One cost of one line. */
export interface EntryOnLine extends LineOnWedding {
  readonly entryId: string;
}

const toList = (rows: readonly CostEntryRow[]): CostEntryList => ({
  items: rows.map(({ id, description, amount, incurredAt, by, updatedAt, invoice }) => ({
    id,
    description,
    amount: toInternalMoney(amount),
    incurredAt: isoDay(incurredAt),
    by,
    invoiceNumber: invoice?.invoiceNumber ?? null,
    updatedAt: updatedAt.toISOString(),
  })),
  total: sumOfCosts(rows),
});

function assertDayCame(day: string | undefined): void {
  if (day === undefined || day <= indiaDay(new Date())) return;
  throw errors.validation([
    { path: "incurredAt", message: "Write a cost down once its day has come" },
  ]);
}

/**
 * What AMPM spent on each line of a wedding's budget (TW-37, D-324), RESTRICTED-FINANCE throughout. The teams
 * write costs down on their own lines; only Finance and the Super Admin put one right or take one off
 * (permission-matrix §5.7). One that came from a supplier's invoice follows that invoice and is not changed here
 * (`InvoiceCosts`). Every answer is the line's costs as the change left them, with what they come to.
 */
@Injectable()
export class CostEntries {
  constructor(
    private readonly records: WeddingRecords,
    private readonly writes: BudgetWrites,
    private readonly lines: BudgetLinesRepository,
    private readonly entries: CostEntriesRepository,
    private readonly audit: AuditService,
  ) {}

  async list(
    principal: Principal,
    access: Access,
    { projectId, lineId }: LineOnWedding,
  ): Promise<CostEntryList> {
    await this.records.require(principal, access, projectId);
    const reach = costEntryReach(toPolicyPrincipal(principal), "read", projectId);
    if (!(await this.lines.find(projectId, lineId, reach))) throw errors.notFound();
    return toList(await this.entries.on(lineId));
  }

  add(
    principal: Principal,
    access: Access,
    at: LineOnWedding,
    { amount, ...rest }: CostEntryCreateRequest,
  ): Promise<CostEntryList> {
    assertDayCame(rest.incurredAt);
    const data = { ...rest, amount: moneyToDecimalString(amount) };
    return this.on(principal, access, at, "create", async (held) => {
      if ((await this.entries.count(at.lineId, held.tx)) >= MAX_COST_ENTRIES) {
        throw errors.conflict(`A line holds ${MAX_COST_ENTRIES} costs at most`);
      }
      const { projectId, lineId: budgetLineId } = at;
      const on = { projectId, budgetLineId, createdBy: staffId(principal) };
      const id = await this.entries.create(data, on, held.tx);
      const after = { budgetLineId, ...data };
      await this.record(held, { action: "create", entityId: id, after });
    });
  }

  correct(
    principal: Principal,
    access: Access,
    { entryId, ...at }: EntryOnLine,
    { amount, ...rest }: CostEntryUpdateRequest,
  ): Promise<CostEntryList> {
    assertDayCame(rest.incurredAt);
    const request = {
      ...rest,
      ...(amount === undefined ? {} : { amount: moneyToDecimalString(amount) }),
    };
    return this.on(principal, access, at, "update", async (held) => {
      const stored = await this.stored(held, at.lineId, entryId);
      const { before, after } = changesOf<Partial<CostEntryData>>(stored, request);
      if (!isChanged({ before, after })) return;
      await this.entries.update(entryId, after, staffId(principal), held.tx);
      await this.record(held, { action: "update", entityId: entryId, before, after });
    });
  }

  remove(
    principal: Principal,
    access: Access,
    { entryId, ...at }: EntryOnLine,
  ): Promise<CostEntryList> {
    return this.on(principal, access, at, "delete", async (held) => {
      const before = await this.stored(held, at.lineId, entryId);
      const gone = { deletedAt: new Date() };
      await this.entries.update(entryId, gone, staffId(principal), held.tx);
      await this.record(held, { action: "delete", entityId: entryId, before });
    });
  }

  /** Changes the costs of a line the caller may do this on, and answers them as they then are. */
  private on(
    principal: Principal,
    access: Access,
    { projectId, lineId }: LineOnWedding,
    action: CostEntryAction,
    change: (held: HeldBudget) => Promise<void>,
  ): Promise<CostEntryList> {
    const reach = costEntryReach(toPolicyPrincipal(principal), action, projectId);
    return this.writes.on(principal, access, projectId, async (held) => {
      await this.writes.line(held, lineId, reach);
      await change(held);
      return toList(await this.entries.on(lineId, held.tx));
    });
  }

  /** One that was written down here, as it stands. */
  private async stored({ tx }: HeldBudget, lineId: string, id: string): Promise<CostEntryData> {
    const row = await this.entries.find(lineId, id, tx);
    if (!row) throw errors.notFound();
    const { description, amount, incurredAt, invoice } = row;
    if (invoice) {
      throw errors.conflict(`It comes from invoice ${invoice.invoiceNumber}. Change it there.`);
    }
    return { description, amount: amount.toFixed(2), incurredAt: isoDay(incurredAt) };
  }

  /** Every change of a cost is audited, with its wedding (permission-matrix §9). */
  private async record(
    { projectId, tx }: HeldBudget,
    event: Omit<AuditInput, "entityType" | "projectId">,
  ): Promise<void> {
    await this.audit.record({ entityType: "cost_entry", projectId, ...event }, tx);
  }
}
