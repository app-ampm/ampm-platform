import { Injectable } from "@nestjs/common";
import type { CalendarEntry, DayFunction } from "@ampm/core";

import { isOnTeam, weddingsRead, type CalendarAsk } from "../../calendar/calendar-ask.js";
import { clockTime, isoDay } from "../../db/stored-times.js";
import type { Principal } from "../../policy/principal.types.js";
import { toDayFunction } from "./day-function.view.js";
import { WeddingFunctionsRepository } from "./wedding-functions.repository.js";

/** The functions of some weddings on the team's calendar (TW-02, D-341), for who reads them: none that is cancelled. */
@Injectable()
export class FunctionDays {
  constructor(private readonly functions: WeddingFunctionsRepository) {}

  async on(principal: Principal, ask: CalendarAsk): Promise<CalendarEntry[]> {
    const projectIds = weddingsRead(principal, "functions.functions.read", ask);
    const rows = await this.functions.between(projectIds, ask);
    return rows.flatMap((row) => {
      const wedding = ask.weddings.get(row.projectId);
      if (!wedding) return [];
      return [
        {
          kind: "function" as const,
          id: row.id,
          day: isoDay(row.functionDate),
          time: row.startTime && clockTime(row.startTime),
          until: row.endTime && clockTime(row.endTime),
          title: row.name,
          typeKey: row.functionType.typeKey,
          isConfirmed: row.status === "confirmed",
          isMine: isOnTeam(principal, row.projectId),
          wedding,
        },
      ];
    });
  }

  /** Those of today at these weddings, by the wedding, for who reads them (D-421). */
  async today(
    principal: Principal,
    ask: CalendarAsk,
  ): Promise<ReadonlyMap<string, readonly DayFunction[]>> {
    const projectIds = weddingsRead(principal, "functions.functions.read", ask);
    if (projectIds.length === 0) return new Map();
    const rows = await this.functions.today(projectIds, ask.from);
    return new Map(
      projectIds.map((id) => [
        id,
        rows.filter(({ projectId }) => projectId === id).map(toDayFunction),
      ]),
    );
  }
}
