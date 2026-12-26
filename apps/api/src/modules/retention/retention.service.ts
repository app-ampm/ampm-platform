import { Injectable } from "@nestjs/common";
import {
  addDays,
  indiaDay,
  RETENTION_BATCH,
  type RetentionAnswered,
  type RetentionApproval,
  type RetentionKeep,
  type RetentionProposals,
  type RetentionResult,
} from "@ampm/core";

import type { Agreed } from "../../common/kept-for-a-time.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { ConfigService } from "../admin/config/config.service.js";
import { RetentionErasures } from "./retention-erasures.service.js";
import { type ProposalRow, RetentionRepository, subjectOf } from "./retention.repository.js";
import { toProposal } from "./retention.view.js";

const skipped = (id: string): RetentionAnswered => ({ id, outcome: "skipped", count: 0 });

/**
 * What was kept long enough, and what a Super Admin says to it (AC-15.8, AC-27.3, D-395): it goes for good, or it is kept
 * so many days more, for a reason. Each answer is audited with who gave it, on one proposal after another, so that one
 * that fails leaves the rest as they are.
 */
@Injectable()
export class RetentionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repo: RetentionRepository,
    private readonly config: ConfigService,
    private readonly erasures: RetentionErasures,
    private readonly audit: AuditService,
  ) {}

  async list(now: Date = new Date()): Promise<RetentionProposals> {
    const today = indiaDay(now);
    const [periods, rows] = await Promise.all([
      this.config.get("retention.periods"),
      this.repo.waiting(today, RETENTION_BATCH + 1),
    ]);
    return {
      periods,
      items: rows.slice(0, RETENTION_BATCH).map((row) => toProposal(row, today)),
      isMore: rows.length > RETENTION_BATCH,
    };
  }

  async approve(
    { ids }: RetentionApproval,
    principal: Principal,
    now: Date = new Date(),
  ): Promise<RetentionResult> {
    const agreed = { by: staffId(principal), at: now };
    const items: RetentionAnswered[] = [];
    for (const id of ids) items.push(await this.approveOne(id, agreed));
    return { items };
  }

  async keep(
    { ids, days, reason }: RetentionKeep,
    principal: Principal,
    now: Date = new Date(),
  ): Promise<RetentionResult> {
    const agreed = { by: staffId(principal), at: now };
    const until = addDays(indiaDay(now), days);
    const items: RetentionAnswered[] = [];
    for (const id of ids) items.push(await this.keepOne(id, { until, reason }, agreed));
    return { items };
  }

  private async approveOne(id: string, agreed: Agreed): Promise<RetentionAnswered> {
    const { at: now } = agreed;
    const row = await this.prisma.$transaction(async (tx) => {
      const found = await this.repo.hold(id, indiaDay(now), tx);
      if (!found || found.status === "approved") return found;
      await this.repo.approve(id, agreed, tx);
      await this.record("approve", found, { goes: true, items: found.itemCount }, tx);
      return found;
    });
    if (!row) return skipped(id);
    // One that was agreed to before is finished on that yes, not on this one.
    const { decidedBy: by, decidedAt: at } = row;
    const before = row.status === "approved" && by && at ? { by, at } : agreed;
    return this.erasures.carryOut(row, before, now);
  }

  private keepOne(
    id: string,
    longer: { readonly until: string; readonly reason: string },
    agreed: Agreed,
  ): Promise<RetentionAnswered> {
    return this.prisma.$transaction(async (tx) => {
      const row = await this.repo.hold(id, indiaDay(agreed.at), tx);
      if (!row || row.status === "approved") return skipped(id);
      await this.repo.keep(id, longer, agreed, tx);
      await this.record("update", row, { goes: false, ...longer }, tx);
      return { id, outcome: "kept", count: row.itemCount };
    });
  }

  private record(
    action: "approve" | "update",
    row: ProposalRow,
    said: Readonly<Record<string, unknown>>,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const of = { entityType: "retention_proposal", entityId: row.id } as const;
    const projectId = row.projectId ?? undefined;
    const after = { retention: row.kind, subject: subjectOf(row), ...said };
    return this.audit.record({ action, ...of, projectId, after, maskImages: false }, tx);
  }
}
