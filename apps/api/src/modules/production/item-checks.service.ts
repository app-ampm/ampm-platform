import { Injectable } from "@nestjs/common";
import type { ProductionStatus } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { CheckEvidence, type EvidenceStanding } from "../readiness/check-evidence.service.js";
import { ProductionItemsRepository } from "./production-items.repository.js";

/** The thing whose change is followed, and who made it. */
export interface ItemMoved {
  readonly id: string;
  readonly name: string;
  readonly actorId: string;
  readonly when: Date;
}

/**
 * How things stand behind a check: whole once each is tested, missing while one is not yet. One taken down again says
 * nothing any more, so striking a stage after the function opens no check.
 *
 * @example
 * standingOf(["tested", "struck"]); // "whole"
 * standingOf(["tested", "delivered"]); // "missing"
 */
export function standingOf(statuses: readonly ProductionStatus[]): EvidenceStanding["standing"] {
  const counted = statuses.filter((status) => status !== "struck");
  if (counted.length === 0) return "none";
  return counted.every((status) => status === "tested") ? "whole" : "missing";
}

/** Tells the checks a thing stands behind, or stood behind until now, how all of it stands (AC-13.4, D-405). */
@Injectable()
export class ItemChecks {
  constructor(
    private readonly items: ProductionItemsRepository,
    private readonly evidence: CheckEvidence,
  ) {}

  async follow(
    projectId: string,
    checkIds: readonly (string | null)[],
    { id: itemId, ...by }: ItemMoved,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    for (const checkId of new Set(checkIds)) {
      if (checkId === null) continue;
      const behind = await this.items.behind(checkId, tx);
      const standing = standingOf(behind.map(({ status }) => status));
      await this.evidence.follow({ projectId, checkId }, { ...by, itemId, standing }, tx);
    }
  }
}
