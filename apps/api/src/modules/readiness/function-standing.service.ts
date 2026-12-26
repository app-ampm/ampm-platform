import { Injectable } from "@nestjs/common";
import { readinessOf } from "@ampm/core";
import { canTransition } from "@ampm/policy";

import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { WeddingFunctionsRepository } from "../functions/wedding-functions.repository.js";
import { ChecksRepository } from "./checks.repository.js";
import { standingOf } from "./checks.view.js";

type Tx = Prisma.TransactionClient;

const ENTITY = "function";
const MACHINE = "function_readiness";

/** One function of a held wedding. */
export interface FunctionAt {
  readonly projectId: string;
  readonly functionId: string;
}

/**
 * How ready a function is, worked out from its checks and written on it whenever one of them changes (A-26, AC-13.3).
 * Nobody writes it by hand, and nothing worked out here touches a function that is live or over.
 */
@Injectable()
export class FunctionStanding {
  constructor(
    private readonly functions: WeddingFunctionsRepository,
    private readonly checks: ChecksRepository,
    private readonly audit: AuditService,
  ) {}

  /** Writes where the function's checks put it, in the change that moved one of them. */
  async settle({ projectId, functionId }: FunctionAt, tx: Tx): Promise<void> {
    const row = await this.functions.find(projectId, functionId, tx);
    if (!row) return;
    const list = await this.checks.ofFunction(functionId, tx);
    const from = row.readinessStatus;
    const to = readinessOf((list?.items ?? []).map((check) => standingOf(check, new Date())));
    if (from === to || !canTransition({ type: "system" }, MACHINE, from, to, { projectId })) return;
    await this.functions.setReadiness(functionId, to, tx);
    const images = { before: { readiness: from }, after: { readiness: to } };
    const event = { action: "update", entityType: ENTITY, entityId: functionId } as const;
    await this.audit.record({ ...event, projectId, ...images }, tx);
  }
}
