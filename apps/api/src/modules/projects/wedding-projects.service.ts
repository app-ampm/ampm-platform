import { Injectable } from "@nestjs/common";
import {
  errors,
  formatDay,
  type WeddingProjectCounts,
  type WeddingProjectListQuery,
  type WeddingProjectPage,
  type WeddingProjectStaffView,
  type WeddingProjectStatus,
  type WeddingProjectUpdateRequest,
} from "@ampm/core";
import { can } from "@ampm/policy";

import { changesOf, isChanged, type Changes } from "../../common/changes.js";
import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { isoDay, storedDay } from "../../db/stored-times.js";
import { functionOutside } from "../../db/wedding-functions.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { LargeChanges } from "../changes/large-changes.service.js";
import { AgreementLinks } from "../crm/service-agreements/agreement-links.service.js";
import { WeddingChecks } from "./wedding-checks.service.js";
import { WeddingNotices } from "./wedding-notices.js";
import {
  WeddingProjectsRepository,
  type WeddingPatch,
  type WeddingRow,
} from "./wedding-projects.repository.js";
import { toWeddingStaffView, toWeddingSummary } from "./wedding-projects.view.js";
import { WeddingTeamRepository } from "./wedding-team.repository.js";

const NOTES = "projects.project_internal_notes";
/** Once a wedding has begun, its dates may be corrected to days that have passed. */
const BEGUN: ReadonlySet<WeddingProjectStatus> = new Set(["live", "closure"]);

/** A wedding as an edit would send it, its days as the wire has them. */
const asSent = (row: WeddingRow) => ({
  ...row,
  dateFrom: isoDay(row.dateFrom),
  dateTo: isoDay(row.dateTo),
});

function toPatch({ dateFrom, dateTo, ...rest }: WeddingProjectUpdateRequest): WeddingPatch {
  return {
    ...rest,
    ...(dateFrom === undefined ? {} : { dateFrom: storedDay(dateFrom) }),
    ...(dateTo === undefined ? {} : { dateTo: storedDay(dateTo) }),
  };
}

const movesDays = ({ after }: Changes<WeddingProjectUpdateRequest>): boolean =>
  after.dateFrom !== undefined || after.dateTo !== undefined;

/**
 * The staff read and edit of weddings (TW-30, TW-32). A wedding outside the caller's scope is a 404
 * (AC-06.3, AC-06.4). Its status moves through its own route, never an edit.
 */
@Injectable()
export class WeddingProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly weddings: WeddingProjectsRepository,
    private readonly checks: WeddingChecks,
    private readonly team: WeddingTeamRepository,
    private readonly agreements: AgreementLinks,
    private readonly audit: AuditService,
    private readonly notices: WeddingNotices,
    private readonly changes: LargeChanges,
  ) {}

  async list(
    principal: Principal,
    access: Access,
    query: WeddingProjectListQuery,
  ): Promise<WeddingProjectPage> {
    const { rows, nextCursor } = await this.weddings.list(principal, access.scope, query);
    const reader = toPolicyPrincipal(principal);
    return { items: rows.map((row) => toWeddingSummary(row, reader)), nextCursor };
  }

  counts(principal: Principal, access: Access): Promise<WeddingProjectCounts> {
    return this.weddings.counts(principal, access.scope, staffId(principal));
  }

  async get(principal: Principal, access: Access, id: string): Promise<WeddingProjectStaffView> {
    const row = await this.require(principal, access, id);
    const showNotes = this.mayNotes(principal, id, "read");
    return toWeddingStaffView(row, { showNotes, reader: toPolicyPrincipal(principal) });
  }

  async update(
    principal: Principal,
    access: Access,
    id: string,
    request: WeddingProjectUpdateRequest,
  ): Promise<WeddingProjectStaffView> {
    const row = await this.require(principal, access, id);
    if (request.internalNotes !== undefined && !this.mayNotes(principal, id, "update")) {
      throw errors.forbidden("You cannot change this wedding's internal notes");
    }
    if (row.status === "closed") throw errors.conflict("This wedding is closed");
    const changes = changesOf<WeddingProjectUpdateRequest>(asSent(row), request);
    if (isChanged(changes)) {
      await this.assertHolds(row, changes.after);
      const actorId = staffId(principal);
      await this.write(row, changes, actorId);
      await this.notices.leadGiven(id, changes.after.projectLeadUserId, actorId);
      if (movesDays(changes)) await this.changes.announce(id);
    }
    return this.get(principal, access, id);
  }

  /** Refuses a change that names something that is not there, or that leaves the dates out of order. */
  private async assertHolds(row: WeddingRow, after: WeddingProjectUpdateRequest): Promise<void> {
    const dateFrom = after.dateFrom ?? isoDay(row.dateFrom);
    const dateTo = after.dateTo ?? isoDay(row.dateTo);
    if (dateTo < dateFrom) {
      const path = after.dateTo === undefined ? "dateFrom" : "dateTo";
      const message = "The last day can't be before the first day";
      throw errors.validation([{ path, message }]);
    }
    await this.checks.assert({
      ...after,
      dateTo: BEGUN.has(row.status) ? undefined : after.dateTo,
    });
  }

  private async write(
    row: WeddingRow,
    changes: Changes<WeddingProjectUpdateRequest>,
    actorId: string,
  ): Promise<void> {
    const { after } = changes;
    const { projectLeadUserId: leadUserId, primaryServiceAgreementId: agreementId } = after;
    await this.prisma.$transaction(async (tx) => {
      if (agreementId) await this.takeAgreement(row, agreementId, actorId, tx);
      if (leadUserId) await this.team.handOver({ projectId: row.id, leadUserId, actorId }, tx);
      await this.weddings.update(row.id, toPatch(after), actorId, tx);
      if (movesDays(changes)) await this.noteDays(row, changes, actorId, tx);
      if ("dateFrom" in after || "dateTo" in after || "datesTentative" in after) {
        await this.assertFunctionsWithin(row.id, tx);
      }
      await this.audit.record(
        {
          action: "update",
          entityType: "wedding_project",
          entityId: row.id,
          projectId: row.id,
          ...changes,
        },
        tx,
      );
    });
  }

  /**
   * Once a wedding's dates are settled every function is on one of its days, so days that leave one out are
   * refused on the end it falls beyond. Asked after the write, which holds the wedding: no function can be
   * moved in between.
   */
  private async assertFunctionsWithin(id: string, tx: Prisma.TransactionClient): Promise<void> {
    const days = await this.weddings.daysOf(id, tx);
    const outside = days.datesTentative ? null : await functionOutside(tx, id, days);
    if (!outside) return;
    const isBefore = outside.functionDate < days.dateFrom;
    const message = `${outside.name} is on ${formatDay(isoDay(outside.functionDate))}. Move it first, or keep the dates tentative.`;
    throw errors.validation([{ path: isBefore ? "dateFrom" : "dateTo", message }]);
  }

  /** New days are a large change whatever the figures say (R18): everyone the wedding touches looks again. */
  private async noteDays(
    row: WeddingRow,
    { after }: Changes<WeddingProjectUpdateRequest>,
    changedByUserId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const before = { dateFrom: isoDay(row.dateFrom), dateTo: isoDay(row.dateTo) };
    const { dateFrom = before.dateFrom, dateTo = before.dateTo } = after;
    const facts = { kind: "wedding_dates", before, after: { dateFrom, dateTo } } as const;
    await this.changes.note({ projectId: row.id, facts, changedByUserId }, tx);
  }

  /** The main agreement is one already on this wedding, or one of the client's that it now takes. */
  private async takeAgreement(
    { id: projectId, accountId }: WeddingRow,
    agreementId: string,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    if (await this.agreements.isOn(agreementId, projectId)) return;
    const link = { accountId, projectId, ids: [agreementId], actorId };
    if ((await this.agreements.link(link, tx)).length > 0) return;
    const message = "Choose one of this client's agreements";
    throw errors.validation([{ path: "primaryServiceAgreementId", message }]);
  }

  private mayNotes(principal: Principal, projectId: string, action: "read" | "update"): boolean {
    return can(toPolicyPrincipal(principal), `${NOTES}.${action}`, { projectId });
  }

  private async require(principal: Principal, access: Access, id: string): Promise<WeddingRow> {
    const row = await this.weddings.find(principal, access.scope, id);
    if (!row) throw errors.notFound();
    return row;
  }
}
