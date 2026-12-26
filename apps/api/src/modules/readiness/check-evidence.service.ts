import { Injectable } from "@nestjs/common";

import type { Prisma } from "../../generated/prisma/client.js";
import { CheckRecord, type CheckAt } from "./check-record.service.js";
import { ChecksRepository, type CheckPatch } from "./checks.repository.js";
import { NO_EXCEPTION } from "./checks.view.js";

/** What stands behind a check, as its own module says it. */
export interface EvidenceStanding {
  /** Whether all of it is there and tested, or some of it no longer is; neither while nothing says so. */
  readonly standing: "whole" | "missing" | "none";
  /** What was tested last, for the check to name. */
  readonly itemId: string;
  readonly name: string;
  readonly actorId: string;
  readonly when: Date;
}

const OPEN_AGAIN: CheckPatch = {
  status: "pending",
  completedAt: null,
  completedBy: null,
  doneWithItemId: null,
};

/**
 * A check that a thing of the function answers (AC-13.4, D-405): done once everything behind it is tested, and open again
 * once some of it no longer is. One that somebody marked by hand is theirs, and is never opened from here.
 */
@Injectable()
export class CheckEvidence {
  constructor(
    private readonly checks: ChecksRepository,
    private readonly record: CheckRecord,
  ) {}

  /** Follows what now stands behind the check, in the change that moved it; the wedding is held. */
  async follow(at: CheckAt, by: EvidenceStanding, tx: Prisma.TransactionClient): Promise<void> {
    // Taken away since it was linked: nothing waits for the thing any more.
    if (!(await this.checks.find(at.projectId, at.checkId, tx))) return;
    const { standing, itemId, name, actorId, when } = by;
    await this.record.writeIn(
      at,
      async (row) => {
        const isWaiting = row.status === "pending" || row.status === "blocked";
        if (standing === "whole" && isWaiting) {
          const done = { status: "done", completedAt: when, completedBy: actorId } as const;
          const mark = { ...done, blockedReason: null, doneWithItemId: itemId, ...NO_EXCEPTION };
          await this.checks.update(at.checkId, mark, actorId, tx);
          const after = { status: "done", tested: name, happenedAt: when.toISOString() };
          return { action: "update", before: { status: row.status }, after };
        }
        if (standing === "missing" && row.status === "done" && row.doneWithItemId !== null) {
          await this.checks.update(at.checkId, OPEN_AGAIN, actorId, tx);
          const after = { status: "pending", notTested: name };
          return { action: "update", before: { status: row.status }, after };
        }
        return null;
      },
      tx,
    );
  }
}
