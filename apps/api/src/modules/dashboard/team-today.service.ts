import { Injectable } from "@nestjs/common";
import { indiaDay, type DayFunction, type NextCall, type TeamToday } from "@ampm/core";

import type { Principal } from "../../policy/principal.types.js";
import { FunctionDays } from "../functions/function-days.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { ShiftDays } from "../roster/shift-days.service.js";
import { CuesRepository } from "../run-of-show/cues.repository.js";

const isGoingOn = ({ wentLiveAt, endedAt }: DayFunction): boolean =>
  wentLiveAt !== null && endedAt === null;

/**
 * What is on today, on the team's first page (TW-01, D-421): the weddings somebody opens that have a function today or
 * going on, or on which they work today, with their own times and the next moment they call.
 */
@Injectable()
export class TeamTodayReads {
  constructor(
    private readonly weddings: WeddingRecords,
    private readonly functions: FunctionDays,
    private readonly shifts: ShiftDays,
    private readonly cues: CuesRepository,
  ) {}

  async of(principal: Principal, now: Date = new Date()): Promise<TeamToday> {
    const day = indiaDay(now);
    const open = (await this.weddings.onCalendar(principal)).filter(
      ({ status }) => status !== "closed",
    );
    const weddings = new Map(open.map(({ id, name }) => [id, { id, name }]));
    const ids = [...weddings.keys()];
    const [functions, shifts] = await Promise.all([
      this.functions.today(principal, { from: day, to: day, weddings }),
      this.shifts.today(principal, ids, day),
    ]);
    const calls = await this.calls(principal, [...functions.values()].flat());
    const all = [...weddings.values()].map((wedding) => ({
      wedding,
      functions: [...(functions.get(wedding.id) ?? [])],
      shifts: [...(shifts.get(wedding.id) ?? [])],
      call: calls.get(wedding.id) ?? null,
    }));
    return { weddings: all.filter((each) => each.functions.length + each.shifts.length > 0) };
  }

  /** The next one of each wedding. Before a function begins its sheet is whoever's who writes it, so none is named. */
  private async calls(
    principal: Principal,
    functions: readonly DayFunction[],
  ): Promise<ReadonlyMap<string, NextCall>> {
    const begun = functions.filter(isGoingOn).map(({ id }) => id);
    if (principal.type !== "staff" || begun.length === 0) return new Map();
    const rows = await this.cues.callsOf(begun, principal.userId);
    // The soonest is written last, so that it is the one that stays.
    return new Map(
      rows.reverse().map(({ id, projectId, functionId, cue, plannedStart }) => {
        const call = { id, functionId, title: cue, startsAt: plannedStart.toISOString() };
        return [projectId, call];
      }),
    );
  }
}
