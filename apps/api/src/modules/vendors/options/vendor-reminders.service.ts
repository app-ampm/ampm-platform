import { Injectable } from "@nestjs/common";
import {
  errors,
  vendorsToRemindOf,
  vendorsUndecided,
  type VendorAsked,
  type VendorReminderResult,
} from "@ampm/core";

import type { Access } from "../../../common/request-context.js";
import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { AuditService } from "../../../policy/audit.service.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { WeddingApprovers } from "../../../policy/wedding-approvers.js";
import { assertWeddingOpen } from "../../approvals/approval-requests.service.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { VendorOptionNotices } from "./vendor-option-notices.js";
import { VendorOptionsRepository, type VendorOptionRow } from "./vendor-options.repository.js";

const NOBODY = "Nobody from the family who can answer has signed in yet";
const NOTHING = "The family has nothing to choose now";
const TODAY = "They were sent these or reminded today already. Try again tomorrow.";

/** An option with what says whether the family has still to answer about it. */
interface Asked extends VendorAsked {
  readonly id: string;
}

const asked = (row: VendorOptionRow): Asked => ({
  id: row.id,
  category: row.category,
  function: row.weddingFunction,
  status: row.status,
  presentedAt: row.presentedAt?.toISOString() ?? null,
  remindedAt: row.remindedAt?.toISOString() ?? null,
});

/** The vendor's function, if it has one, still goes ahead. */
const goesAhead = ({ weddingFunction }: VendorOptionRow): boolean =>
  !weddingFunction || (weddingFunction.status !== "cancelled" && !weddingFunction.deletedAt);

/**
 * Reminds a wedding's family of the vendors it has still to choose from (TW-38, D-333): one message to each of those
 * who may answer, whatever the number of vendors, once a day at most and never on the day they were sent, as for
 * approvals (D-318).
 */
@Injectable()
export class VendorReminders {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly options: VendorOptionsRepository,
    private readonly approvers: WeddingApprovers,
    private readonly notices: VendorOptionNotices,
    private readonly audit: AuditService,
  ) {}

  async remind(
    principal: Principal,
    access: Access,
    projectId: string,
    now: Date = new Date(),
  ): Promise<VendorReminderResult> {
    await this.records.requireOpen(principal, access, projectId);
    const people = (await this.approvers.of([projectId])).filter(({ isActive }) => isActive);
    if (people.length === 0) throw errors.conflict(NOBODY);
    await this.prisma.$transaction(async (tx) => {
      // The wedding is held, so of two who press at once the second is told it was done today.
      assertWeddingOpen(await this.records.hold(projectId, tx));
      const rows = (await this.options.list(projectId, tx)).filter(goesAhead).map(asked);
      if (vendorsUndecided(rows).length === 0) throw errors.conflict(NOTHING);
      const due = vendorsToRemindOf(rows, now);
      if (due.length === 0) throw errors.conflict(TODAY);
      for (const { id } of due) await this.mark(id, projectId, staffId(principal), now, tx);
    });
    await this.notices.reminded(
      projectId,
      people.map(({ userId }) => userId),
    );
    return { reminded: people.length };
  }

  private async mark(
    entityId: string,
    projectId: string,
    actorId: string,
    remindedAt: Date,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await this.options.update(entityId, { remindedAt }, actorId, tx);
    const after = { remindedAt: remindedAt.toISOString() };
    await this.audit.record(
      {
        action: "update",
        entityType: "vendor_assignment",
        entityId,
        projectId,
        after,
        maskImages: false,
      },
      tx,
    );
  }
}
