import { Injectable } from "@nestjs/common";
import {
  errors,
  phoneChange,
  phoneChangeKind,
  type PhoneChangeKind,
  type PhoneClash,
  type WeddingPhoneClashes,
} from "@ampm/core";
import { can, readKeyFor } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { PhoneChangeTakers } from "./phone-change-takers.js";
import { PhoneChangesRepository, type NotTakenRow } from "./phone-changes.repository.js";
import { RecordTitles } from "./record-titles.service.js";

/** One of a wedding's. */
export interface ClashAt {
  readonly projectId: string;
  readonly changeId: string;
}

/**
 * What the team's phones sent that AMPM didn't take, for whoever runs the wedding (AC-33.3, D-415): they read what was
 * done and what stands, put it right on its own page if it needs that, and let it go.
 */
@Injectable()
export class PhoneClashes {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly changes: PhoneChangesRepository,
    private readonly takers: PhoneChangeTakers,
    private readonly titles: RecordTitles,
    private readonly audit: AuditService,
  ) {}

  async list(
    principal: Principal,
    access: Access,
    projectId: string,
  ): Promise<WeddingPhoneClashes> {
    await this.records.require(principal, access, projectId);
    const rows = await this.changes.notLookedAt(
      projectId,
      await this.kindsOf(principal, projectId),
    );
    const mine = rows.map((row) => ({ ...row, kind: phoneChangeKind.parse(row.kind) }));
    const titles = await this.titles.of(projectId, mine);
    return { clashes: mine.map((row) => toClash(row, titles.get(row.recordId) ?? null)) };
  }

  /** Lets one go, once they have looked. One that somebody else let go of meanwhile is gone as well. */
  async looked(
    principal: Principal,
    access: Access,
    { projectId, changeId }: ClashAt,
  ): Promise<WeddingPhoneClashes> {
    const { clashes } = await this.list(principal, access, projectId);
    if (clashes.some(({ id }) => id === changeId)) {
      await this.prisma.$transaction(async (tx) => {
        const at = { lookedAt: new Date(), lookedBy: staffId(principal) };
        if (!(await this.changes.look(changeId, at, tx))) return;
        const { lookedAt } = at;
        await this.audit.record(
          {
            ...{ action: "update", entityType: "phone_change", entityId: changeId, projectId },
            after: { lookedAt: lookedAt.toISOString() },
          },
          tx,
        );
      });
      return this.list(principal, access, projectId);
    }
    const kinds = await this.kindsOf(principal, projectId);
    if (!(await this.changes.isOf(projectId, changeId, kinds))) throw errors.notFound();
    return this.list(principal, access, projectId);
  }

  /** What they may be told of: nothing of guests while guests are switched off. */
  private async kindsOf(principal: Principal, projectId: string): Promise<PhoneChangeKind[]> {
    const theirs = phoneChangeKind.options.filter((k) => this.mayRead(principal, projectId, k));
    const on = await Promise.all(theirs.map((kind) => this.takers.isSwitchedOn(kind)));
    return theirs.filter((_, index) => on[index]);
  }

  /** A role that runs weddings and reads no incidents, say, isn't told of them here either. */
  private mayRead(principal: Principal, projectId: string, kind: PhoneChangeKind): boolean {
    const key = readKeyFor(this.takers.requirementOf(kind).key);
    return key !== null && can(toPolicyPrincipal(principal), key, { projectId });
  }
}

const toClash = (row: NotTakenRow, title: string | null): PhoneClash => {
  const change = phoneChange.safeParse(row.request).data ?? null;
  return {
    id: row.id,
    outcome: row.outcome === "clashed" ? "clashed" : "refused",
    madeBy: row.user,
    happenedAt: row.happenedAt.toISOString(),
    heardAt: row.createdAt.toISOString(),
    of: title ?? (change?.kind === "incident_report" ? change.body.title : null),
    change,
    stands: row.stands,
    message: row.message,
  };
};
