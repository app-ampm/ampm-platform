import { Injectable } from "@nestjs/common";
import { errors } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { ChecksRepository, type CheckAtRow } from "./checks.repository.js";
import { FunctionStanding } from "./function-standing.service.js";
import { CHECK } from "./readiness-keys.js";

/** Which check of which wedding. */
export interface CheckAt {
  readonly projectId: string;
  readonly checkId: string;
}

/** What one change did to a check, in the words of the audit log. */
export interface CheckEvent {
  readonly action: "update" | "delete" | "approve";
  readonly before?: object;
  readonly after?: object;
}

/**
 * One change of a check of a function, whoever makes it: the wedding is held, the check is there, what it does to the
 * function's standing is written with it, and all of it is on the record.
 */
@Injectable()
export class CheckRecord {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly checks: ChecksRepository,
    private readonly standing: FunctionStanding,
    private readonly audit: AuditService,
  ) {}

  /** Answers with the check as it was, and whether anything changed: `change` gives null when nothing had to. */
  async write(
    { projectId, checkId }: CheckAt,
    change: (row: CheckAtRow, tx: Prisma.TransactionClient) => Promise<CheckEvent | null>,
  ): Promise<{ readonly row: CheckAtRow; readonly isChanged: boolean }> {
    return this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const row = await this.checks.find(projectId, checkId, tx);
      const functionId = row?.checklist.functionId;
      if (!row || !functionId) throw errors.notFound();
      const event = await change(row, tx);
      if (!event) return { row, isChanged: false };
      await this.standing.settle({ projectId, functionId }, tx);
      await this.audit.record({ ...event, entityType: CHECK, entityId: checkId, projectId }, tx);
      return { row, isChanged: true };
    });
  }
}
