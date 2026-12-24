import { Injectable } from "@nestjs/common";
import {
  errors,
  type ClientRequestAskers,
  type ClientRequestWriteDown,
  type StaffClientRequestCounts,
  type StaffClientRequestDetail,
  type StaffClientRequestList,
  type StaffClientRequestListQuery,
} from "@ampm/core";
import { canRequest } from "@ampm/policy";

import { PrismaService } from "../../db/prisma.service.js";
import { withItsFunction } from "../../db/wedding-functions.js";
import type { ClientRequestStatus } from "../../generated/prisma/client.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { toStaffRequest } from "./client-requests.view.js";
import { RequestAccess } from "./request-access.service.js";
import { RequestCosts } from "./request-costs.service.js";
import { RequestMaker } from "./request-maker.service.js";
import { RequestNotices } from "./request-notices.js";
import { RequestQueueRepository } from "./request-queue.repository.js";
import { requestScope } from "./request-scope.js";

/** Finished with, whichever way it ended. */
const SETTLED: readonly ClientRequestStatus[] = [
  "answered",
  "rejected",
  "implemented",
  "closed",
  "withdrawn",
];

const total = (
  counts: ReadonlyMap<ClientRequestStatus, number>,
  statuses: readonly ClientRequestStatus[],
): number => statuses.reduce((sum, status) => sum + (counts.get(status) ?? 0), 0);

/**
 * The families' requests as a queue (TW-42), one wedding's or every one's in the caller's reach, and the ones the
 * team writes down for a family that called (D-321): the request is theirs, and they read that AMPM wrote it.
 */
@Injectable()
export class RequestQueue {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: RequestQueueRepository,
    private readonly records: WeddingRecords,
    private readonly maker: RequestMaker,
    private readonly access: RequestAccess,
    private readonly costs: RequestCosts,
    private readonly notices: RequestNotices,
  ) {}

  async list(
    principal: Principal,
    query: StaffClientRequestListQuery,
  ): Promise<StaffClientRequestList> {
    const { rows, nextCursor } = await this.queue.list(
      requestScope(principal),
      staffId(principal),
      query,
    );
    return { items: rows.map(toStaffRequest), nextCursor };
  }

  async counts(principal: Principal, projectId?: string): Promise<StaffClientRequestCounts> {
    const [{ byStatus, theirs }, takeable] = await Promise.all([
      this.queue.counts(requestScope(principal), staffId(principal), projectId),
      this.queue.newOnes(requestScope(principal, "update"), projectId),
    ]);
    return {
      new: total(byStatus, ["submitted"]),
      checking: total(byStatus, ["under_review"]),
      withFamily: total(byStatus, ["clarification_requested"]),
      toDo: total(byStatus, ["accepted"]),
      settled: total(byStatus, SETTLED),
      yours: total(theirs, ["under_review", "clarification_requested", "accepted"]),
      forYou: takeable + total(theirs, ["under_review"]),
    };
  }

  /** Those of a wedding's family one can be written down for. */
  async askers(principal: Principal, projectId: string): Promise<ClientRequestAskers> {
    await this.assertMayWriteDown(principal, projectId);
    return { items: await this.records.familyOf(projectId) };
  }

  async writeDown(
    principal: Principal,
    { askedByUserId, ...asked }: ClientRequestWriteDown,
  ): Promise<StaffClientRequestDetail> {
    const actorId = staffId(principal);
    const { projectId } = asked;
    await this.assertMayWriteDown(principal, projectId);
    const family = await this.records.familyOf(projectId);
    if (!family.some(({ id }) => id === askedByUserId)) {
      throw errors.validation([
        { path: "askedByUserId", message: "Choose somebody of this wedding’s family" },
      ]);
    }
    const theirs = { ...asked, requestedByUserId: askedByUserId, writtenByUserId: actorId };
    const row = await withItsFunction(
      this.prisma.$transaction((tx) => this.maker.make(theirs, tx)),
    );
    await Promise.all([this.notices.sent(row, actorId), this.notices.writtenDown(row)]);
    return this.costs.detail(principal, row);
  }

  /** The 404 of a wedding that is not there for one they don't reach, and a refusal for one they only read. */
  private async assertMayWriteDown(principal: Principal, projectId: string): Promise<void> {
    await this.records.readable(principal, projectId);
    const facts = { projectId, isAboutHotel: false };
    if (!canRequest(toPolicyPrincipal(principal), "create", facts)) throw errors.forbidden();
  }
}
