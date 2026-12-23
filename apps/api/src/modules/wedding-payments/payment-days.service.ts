import { Injectable } from "@nestjs/common";
import type { CalendarEntry } from "@ampm/core";

import { isOnTeam, type CalendarAsk } from "../../calendar/calendar-ask.js";
import { isoDay } from "../../db/stored-times.js";
import type { Principal } from "../../policy/principal.types.js";
import { milestoneScope } from "./owed-scope.js";
import { OwedRepository } from "./owed.repository.js";

/**
 * The days the families' payments are due by, on the team's calendar (TW-02, D-341), for who reads them: what is not
 * paid yet, by its name and never its amount. What AMPM owes its suppliers is not on it (A-4).
 */
@Injectable()
export class PaymentDays {
  constructor(private readonly owed: OwedRepository) {}

  async on(principal: Principal, ask: CalendarAsk): Promise<CalendarEntry[]> {
    const projectIds = [...ask.weddings.keys()];
    const rows = await this.owed.dueBetween(milestoneScope(principal), projectIds, ask);
    return rows.flatMap(({ id, name, projectId, dueDate }) => {
      const wedding = ask.weddings.get(projectId);
      if (!wedding) return [];
      const isMine = isOnTeam(principal, projectId);
      const day = isoDay(dueDate);
      return [{ kind: "payment" as const, id, day, time: null, title: name, isMine, wedding }];
    });
  }
}
