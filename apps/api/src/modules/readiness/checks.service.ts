import { Injectable } from "@nestjs/common";
import {
  errors,
  MAX_CHECKS,
  type CheckCreateRequest,
  type CheckOwnerSent,
  type CheckUpdateRequest,
  type WeddingReadiness,
} from "@ampm/core";
import { can } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingFunctionsRepository } from "../functions/wedding-functions.repository.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { CheckPeople } from "./check-people.service.js";
import { ChecksRepository, type CheckAtRow, type CheckData } from "./checks.repository.js";
import { toOwner } from "./checks.view.js";
import { FunctionStanding, type FunctionAt } from "./function-standing.service.js";
import { CHECK, EXCEPTIONS } from "./readiness-keys.js";
import { Readiness } from "./readiness.service.js";

/** Which check of which wedding. */
export interface CheckAt {
  readonly projectId: string;
  readonly checkId: string;
}

const KEEP_REQUIRED =
  "Only a Super Admin can take away a required check. Ask for an exception instead";

/** A stored check in the words of the audit log. */
const imageOf = (row: CheckAtRow) => ({
  title: row.title,
  isRequired: row.isRequired,
  owner: row.owner?.name ?? row.ownerName,
  dueAt: row.dueAt?.toISOString() ?? null,
});

/** The fields of an edit as they are stored; a time somebody chooses takes the place of the template's. */
const toPatch = ({ owner, dueAt, ...rest }: CheckUpdateRequest): Partial<CheckData> => ({
  ...rest,
  ...(owner === undefined ? {} : toOwner(owner)),
  ...(dueAt === undefined ? {} : { dueAt: dueAt && new Date(dueAt), minutesBefore: null }),
});

/**
 * What the checks of a function say (D-401): whoever runs the wedding, Hospitality and the Super Admin add one, change it
 * and take it away. Making a function ready by dropping what it needs is an exception by another name, so a required
 * check is let go by the Super Admin alone (AC-13.1, Q10).
 */
@Injectable()
export class Checks {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly functions: WeddingFunctionsRepository,
    private readonly checks: ChecksRepository,
    private readonly people: CheckPeople,
    private readonly standing: FunctionStanding,
    private readonly readiness: Readiness,
    private readonly audit: AuditService,
  ) {}

  async add(
    principal: Principal,
    access: Access,
    at: FunctionAt,
    request: CheckCreateRequest,
  ): Promise<WeddingReadiness> {
    const { projectId, functionId } = at;
    await this.records.requireOpen(principal, access, projectId);
    await this.assertOwner(projectId, request.owner);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const listId = await this.listOf(at, tx);
      const { owner, dueAt, ...rest } = request;
      const due = { dueAt: dueAt === null ? null : new Date(dueAt), minutesBefore: null };
      const data = { ...rest, ...toOwner(owner), ...due };
      const id = await this.checks.add(listId, data, staffId(principal), tx);
      await this.standing.settle(at, tx);
      const event = { action: "create", entityType: CHECK, entityId: id } as const;
      await this.audit.record({ ...event, projectId, after: { functionId, ...request } }, tx);
    });
    return this.readiness.read(principal, projectId);
  }

  async change(
    principal: Principal,
    access: Access,
    { projectId, checkId }: CheckAt,
    request: CheckUpdateRequest,
  ): Promise<WeddingReadiness> {
    await this.records.requireOpen(principal, access, projectId);
    await this.assertOwner(projectId, request.owner ?? null);
    await this.write({ projectId, checkId }, async (row, tx) => {
      if (row.isRequired && request.isRequired === false) this.assertMayLetGo(principal, projectId);
      if (row.status === "not_applicable" && request.isRequired) {
        throw errors.conflict("This check is left out. Open it again first");
      }
      await this.checks.update(checkId, toPatch(request), staffId(principal), tx);
      return { action: "update", before: imageOf(row), after: request };
    });
    return this.readiness.read(principal, projectId);
  }

  async remove(principal: Principal, access: Access, at: CheckAt): Promise<WeddingReadiness> {
    await this.records.requireOpen(principal, access, at.projectId);
    await this.write(at, async (row, tx) => {
      if (row.isRequired) this.assertMayLetGo(principal, at.projectId);
      await this.checks.update(at.checkId, { deletedAt: new Date() }, staffId(principal), tx);
      return { action: "delete", before: imageOf(row) };
    });
    return this.readiness.read(principal, at.projectId);
  }

  /** One change of a check: the wedding held, the check there, its function's standing after it, all on the record. */
  private async write(
    { projectId, checkId }: CheckAt,
    change: (
      row: CheckAtRow,
      tx: Prisma.TransactionClient,
    ) => Promise<{ action: "update" | "delete"; before: object; after?: object }>,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const row = await this.checks.find(projectId, checkId, tx);
      const functionId = row?.checklist.functionId;
      if (!row || !functionId) throw errors.notFound();
      const event = await change(row, tx);
      await this.standing.settle({ projectId, functionId }, tx);
      await this.audit.record({ ...event, entityType: CHECK, entityId: checkId, projectId }, tx);
    });
  }

  /** The list a new check goes on: its function's own, once it was given its checks. */
  private async listOf(at: FunctionAt, tx: Prisma.TransactionClient): Promise<string> {
    const { projectId, functionId } = at;
    const row = await this.functions.find(projectId, functionId, tx);
    if (!row) throw errors.notFound();
    if (row.status === "cancelled") throw errors.conflict("This function is cancelled");
    const list = await this.checks.ofFunction(functionId, tx);
    if (!list) throw errors.conflict("Give this function its checks first");
    if (list.items.length >= MAX_CHECKS) {
      throw errors.conflict(`A function has ${MAX_CHECKS} checks at most`);
    }
    return list.id;
  }

  private assertMayLetGo(principal: Principal, projectId: string): void {
    if (can(toPolicyPrincipal(principal), `${EXCEPTIONS}.approve`, { projectId })) return;
    throw errors.forbidden(KEEP_REQUIRED);
  }

  private async assertOwner(projectId: string, owner: CheckOwnerSent): Promise<void> {
    if (owner && "userId" in owner) await this.people.assertOne(projectId, owner.userId);
  }
}
