import { Injectable } from "@nestjs/common";
import { MONEY_CHANGES, type WeddingChange, type WeddingChangeList } from "@ampm/core";
import { budgetReach, canTask, type PolicyPrincipal } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { OPEN_TASK } from "../../db/open-changes.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { factsOf } from "../changes/large-changes.service.js";
import { WeddingChangesRepository, type ChangeRow } from "../changes/wedding-changes.repository.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { ReviewTasks, type ReviewRow } from "../tasks/review-tasks.service.js";

const isWaiting = ({ status }: ReviewRow): boolean => OPEN_TASK.includes(status);

/** One change as this member of the team reads it, with the looks at it whose tasks they may open. */
function toChange(
  row: ChangeRow,
  looks: readonly ReviewRow[],
  reader: PolicyPrincipal,
): WeddingChange {
  const readable = looks.filter(({ projectId, ownerUserId: ownerId, createdBy: creatorId }) =>
    canTask(reader, "read", { projectId, ownerId, creatorId }),
  );
  const waitingFirst = [...readable.filter(isWaiting), ...readable.filter((it) => !isWaiting(it))];
  return {
    id: row.id,
    what: factsOf(row),
    changedAt: row.createdAt.toISOString(),
    changedBy: row.changedBy,
    asked: looks.length,
    waiting: looks.filter(isWaiting).length,
    reviews: waitingFirst.map(({ id, owner, status }) => ({
      taskId: id,
      person: owner,
      status,
      isYours: owner.id === reader.userId,
    })),
  };
}

/**
 * The large changes of a wedding that somebody has still to look at (TW-32, TW-36), for everyone who reads the
 * wedding. One of money is for those who read its whole budget, and who looks at one for those who read tasks;
 * the others are told how many.
 */
@Injectable()
export class ChangeReads {
  constructor(
    private readonly records: WeddingRecords,
    private readonly noted: WeddingChangesRepository,
    private readonly tasks: ReviewTasks,
  ) {}

  async list(principal: Principal, access: Access, projectId: string): Promise<WeddingChangeList> {
    await this.records.require(principal, access, projectId);
    const reader = toPolicyPrincipal(principal);
    const readsMoney = budgetReach(reader, "read", projectId).all;
    const open = (await this.noted.openOn(projectId)).filter(
      ({ kind }) => readsMoney || !MONEY_CHANGES.has(kind),
    );
    const looks = await this.tasks.of(open.map(({ id }) => id));
    const items = open.map((row) =>
      toChange(
        row,
        looks.filter(({ changeId }) => changeId === row.id),
        reader,
      ),
    );
    return { items };
  }
}
