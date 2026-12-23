import { Injectable } from "@nestjs/common";
import type { CalendarEntry } from "@ampm/core";

import { isOnTeam, weddingsRead, type CalendarAsk } from "../../calendar/calendar-ask.js";
import { isoDay } from "../../db/stored-times.js";
import type { Principal } from "../../policy/principal.types.js";
import { AnswerDaysRepository } from "./answer-days.repository.js";
import { ApprovalRegistry } from "./approval-registry.js";

/**
 * The days families were asked to answer by, on the team's calendar (TW-02, D-341), for who reads their approvals:
 * those still waiting, called what the record they are about is called. One whose record is gone is left out.
 */
@Injectable()
export class AnswerDays {
  constructor(
    private readonly answers: AnswerDaysRepository,
    private readonly registry: ApprovalRegistry,
  ) {}

  async on(principal: Principal, ask: CalendarAsk): Promise<CalendarEntry[]> {
    const projectIds = weddingsRead(principal, "creative.approvals.read", ask);
    const rows = await this.answers.between(projectIds, ask);
    const records = await this.registry.describe(rows);
    return rows.flatMap(({ id, projectId, recordId, answerBy }) => {
      const wedding = ask.weddings.get(projectId);
      const title = records.get(recordId)?.title;
      if (!wedding || !title) return [];
      const isMine = isOnTeam(principal, projectId);
      const day = isoDay(answerBy);
      return [{ kind: "answer" as const, id, day, time: null, title, isMine, wedding }];
    });
  }
}
