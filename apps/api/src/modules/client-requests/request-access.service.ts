import { Injectable } from "@nestjs/common";
import { errors, type StaffClientRequestDetail } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { ClientRequestsRepository, type RequestRow } from "./client-requests.repository.js";
import { toStaffDetail } from "./client-requests.view.js";
import { REQUEST_ENTITY, rightsOver } from "./request-moves.js";
import { requestScope } from "./request-scope.js";

/** What changed about a request, for the audit log. */
export interface RequestChange {
  readonly before: unknown;
  readonly after: unknown;
}

/**
 * A family's request as a member of the team reaches it (permission-matrix §5.9): read in their scope, changed
 * while its row is held, and answered with what they may do with it now. One out of their reach is the 404 of
 * one that is not there.
 */
@Injectable()
export class RequestAccess {
  constructor(
    private readonly prisma: PrismaService,
    private readonly requests: ClientRequestsRepository,
    private readonly audit: AuditService,
  ) {}

  async require(
    principal: Principal,
    id: string,
    tx?: Prisma.TransactionClient,
  ): Promise<RequestRow> {
    const row = await this.requests.find(id, requestScope(principal), tx);
    if (!row) throw errors.notFound();
    return row;
  }

  /** Runs one change of a request in the caller's reach, on the row as it then stands. */
  async change<T>(
    principal: Principal,
    id: string,
    work: (row: RequestRow, tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    await this.require(principal, id);
    return this.prisma.$transaction(async (tx) => {
      await this.requests.lock(id, tx);
      return work(await this.require(principal, id, tx), tx);
    });
  }

  async record(
    { id, projectId }: RequestRow,
    change: RequestChange,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const event = { action: "update", entityType: REQUEST_ENTITY, entityId: id } as const;
    await this.audit.record({ ...event, projectId, ...change }, tx);
  }

  detail(principal: Principal, row: RequestRow): StaffClientRequestDetail {
    return toStaffDetail(row, rightsOver(toPolicyPrincipal(principal), row));
  }
}
