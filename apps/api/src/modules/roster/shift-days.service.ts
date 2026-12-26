import { Injectable } from "@nestjs/common";
import {
  addDays,
  indiaClock,
  indiaDay,
  indiaMoment,
  isWeddingDayOn,
  ON_SITE_ROLE_WORDS,
  onSiteRole,
  type CalendarEntry,
  type Shift,
} from "@ampm/core";

import type { CalendarAsk } from "../../calendar/calendar-ask.js";
import type { Principal } from "../../policy/principal.types.js";
import { ConfigService } from "../admin/config/config.service.js";
import { toOwnShift } from "./roster.view.js";
import { ShiftsRepository, type ShiftOnCalendar } from "./shifts.repository.js";

const MIDNIGHT = "00:00";

/**
 * Somebody's own shifts on their calendar, and so on their Today (TW-02, TW-72, D-409): what they were sent, and nobody
 * else's. None while the wedding day is off, since an app from before it does not know what a shift is.
 */
@Injectable()
export class ShiftDays {
  constructor(
    private readonly shifts: ShiftsRepository,
    private readonly config: ConfigService,
  ) {}

  async on(principal: Principal, { from, to, weddings }: CalendarAsk): Promise<CalendarEntry[]> {
    if (principal.type !== "staff" || weddings.size === 0) return [];
    if (!isWeddingDayOn(await this.config.get("feature.flags"))) return [];
    const span = { from: indiaMoment(from, MIDNIGHT), to: indiaMoment(addDays(to, 1), MIDNIGHT) };
    const rows = await this.shifts.ownBetween([...weddings.keys()], principal.userId, span);
    return rows.flatMap((row) => {
      const wedding = weddings.get(row.projectId);
      return wedding ? [{ ...toEntry(row), wedding }] : [];
    });
  }

  /** The same of today, as the roster has them, by the wedding: whoever is on one says that they are there (D-421). */
  async today(
    principal: Principal,
    projectIds: readonly string[],
    day: string,
  ): Promise<ReadonlyMap<string, readonly Shift[]>> {
    if (principal.type !== "staff" || projectIds.length === 0) return new Map();
    const span = { from: indiaMoment(day, MIDNIGHT), to: indiaMoment(addDays(day, 1), MIDNIGHT) };
    const rows = await this.shifts.ownDuring(projectIds, principal.userId, span);
    return new Map(
      projectIds.map((id) => [
        id,
        rows.filter(({ projectId }) => projectId === id).map(toOwnShift),
      ]),
    );
  }
}

function toEntry(row: ShiftOnCalendar) {
  const role = onSiteRole.parse(row.onSiteRole);
  const start = row.shiftStart;
  return {
    kind: "shift" as const,
    id: row.id,
    day: indiaDay(start),
    time: indiaClock(start.toISOString()),
    until: indiaClock(row.shiftEnd.toISOString()),
    title: row.weddingFunction?.name ?? ON_SITE_ROLE_WORDS[role],
    role,
    isMine: true,
  };
}
