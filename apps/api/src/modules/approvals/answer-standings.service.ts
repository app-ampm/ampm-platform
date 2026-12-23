import { Injectable } from "@nestjs/common";
import { indiaDate } from "@ampm/core";

import { isoDay } from "../../db/stored-times.js";
import {
  AnswerStandingsRepository,
  type AskedRow,
  type WaitingRow,
} from "./answer-standings.repository.js";
import { ApprovalRegistry } from "./approval-registry.js";

/** Where the questions to one wedding's family stand. */
export interface AnswerStanding {
  readonly waiting: number;
  /** Those still waiting whose day has passed. */
  readonly late: number;
  readonly given: number;
  /** The one to be answered soonest, today or later. */
  readonly next: { readonly title: string; readonly day: string } | null;
}

export const NO_ANSWERS: AnswerStanding = { waiting: 0, late: 0, given: 0, next: null };

/** A question and what the record it is about is called; no name when that record is gone. */
export type AskedQuestion = AskedRow & { readonly title: string };

/**
 * What the families of some weddings were asked and answered, for the reports (TW-83, D-342). The caller has shown that
 * it reaches those weddings by the report's own right, which this is part of.
 */
@Injectable()
export class AnswerStandings {
  constructor(
    private readonly answers: AnswerStandingsRepository,
    private readonly registry: ApprovalRegistry,
  ) {}

  /** Where each wedding's questions stand; one that was asked nothing is not in the answer. */
  async on(projectIds: readonly string[], now: Date): Promise<ReadonlyMap<string, AnswerStanding>> {
    const [waiting, given] = await Promise.all([
      this.answers.waiting(projectIds),
      this.answers.given(projectIds),
    ]);
    const today = indiaDate(now);
    const next = new Map<string, WaitingRow>();
    for (const row of waiting) {
      if (row.answerBy >= today && !next.has(row.projectId)) next.set(row.projectId, row);
    }
    const records = await this.registry.describe([...next.values()]);
    const asked = projectIds.filter(
      (id) => given.has(id) || waiting.some(({ projectId }) => projectId === id),
    );
    return new Map(
      asked.map((id) => {
        const theirs = waiting.filter(({ projectId }) => projectId === id);
        const soonest = next.get(id);
        const title = soonest && records.get(soonest.recordId)?.title;
        return [
          id,
          {
            waiting: theirs.length,
            late: theirs.filter(({ answerBy }) => answerBy < today).length,
            given: given.get(id) ?? 0,
            next: soonest && title ? { title, day: isoDay(soonest.answerBy) } : null,
          },
        ];
      }),
    );
  }

  /** Every question of these weddings, the newest first and no more than `limit`. */
  async asked(projectIds: readonly string[], limit: number): Promise<AskedQuestion[]> {
    const rows = await this.answers.asked(projectIds, limit);
    const records = await this.registry.describe(rows);
    return rows.map((row) => ({ ...row, title: records.get(row.recordId)?.title ?? "" }));
  }
}
