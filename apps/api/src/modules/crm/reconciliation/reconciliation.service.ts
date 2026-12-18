import { randomUUID } from "node:crypto";

import { Injectable } from "@nestjs/common";
import {
  errors,
  type ReconciliationItemPage,
  type ReconciliationItemView,
  type ReconciliationItemsQuery,
  type ReconciliationRunResult,
  type ReconciliationSummary,
} from "@ampm/core";

import { AuditService } from "../../../policy/audit.service.js";
import { ConfigService } from "../../admin/config/config.service.js";
import {
  ReconciliationRepository,
  type ReconciliationItemRow,
} from "./reconciliation.repository.js";
import { ReconciliationRunService } from "./reconciliation-run.service.js";
import { toReconciliationItemView } from "./reconciliation.view.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const NO_ITEM = "No such reconciliation item";
const NOT_OPEN = "This item is no longer open";

/**
 * TW-80 reconciliation for Finance and the Super Admin (D-239): where it stands, the items to work,
 * resolving one with a note, and a run on demand. Resolving and running are audited; neither changes
 * a payment (the developer's answer of 18 December 2026: fix money records where they live).
 */
@Injectable()
export class ReconciliationService {
  constructor(
    private readonly repo: ReconciliationRepository,
    private readonly runner: ReconciliationRunService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  async summary(now: Date = new Date()): Promise<ReconciliationSummary> {
    const [open, lines, policy] = await Promise.all([
      this.repo.openCounts(),
      this.repo.lineCounts(new Date(now.getTime() - 30 * DAY_MS)),
      this.config.get("finance.reconciliation"),
    ]);
    return {
      open,
      linesLast30Days: lines.lines,
      matchedLast30Days: lines.matched,
      latestReportDate: lines.latest?.toISOString().slice(0, 10) ?? null,
      policy,
    };
  }

  async list(query: ReconciliationItemsQuery): Promise<ReconciliationItemPage> {
    const { rows, nextCursor } = await this.repo.listItems(query);
    return { items: await this.views(rows), nextCursor };
  }

  async resolve(id: string, note: string, actorId: string): Promise<ReconciliationItemView> {
    const item = await this.repo.findItem(id);
    if (!item) throw errors.notFound(NO_ITEM);
    if (item.status !== "open") throw errors.conflict(NOT_OPEN);
    const now = new Date();
    await this.repo.transaction(async (tx) => {
      if (!(await this.repo.resolve(id, note, actorId, now, tx))) throw errors.conflict(NOT_OPEN);
      await this.audit.record(
        {
          action: "update",
          entityType: "reconciliation_item",
          entityId: id,
          before: { status: "open" },
          after: { status: "resolved", note },
          maskImages: false,
        },
        tx,
      );
    });
    const resolved = await this.repo.findItem(id);
    if (!resolved) throw errors.notFound(NO_ITEM);
    const [view] = await this.views([resolved]);
    if (!view) throw errors.notFound(NO_ITEM);
    return view;
  }

  /** Run now, as the daily job would, and record who asked and what it found. */
  async runNow(): Promise<ReconciliationRunResult> {
    const result = await this.runner.run();
    await this.audit.record({
      action: "create",
      entityType: "reconciliation_run",
      entityId: randomUUID(),
      before: {},
      after: result,
      maskImages: false,
    });
    return result;
  }

  private async views(rows: readonly ReconciliationItemRow[]): Promise<ReconciliationItemView[]> {
    const ids = rows.flatMap((row) => (row.resolvedBy ? [row.resolvedBy] : []));
    const names = await this.repo.namesOf(ids);
    return rows.map((row) => toReconciliationItemView(row, names));
  }
}
