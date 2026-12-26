import { Injectable } from "@nestjs/common";
import type { ShiftElsewhere, WeddingRoster } from "@ampm/core";
import { can } from "@ampm/policy";

import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { ConfigService } from "../admin/config/config.service.js";
import { toDayFunction } from "../functions/day-function.view.js";
import { StandingFunctions } from "../functions/standing-functions.service.js";
import { TeamReaders } from "../projects/team-readers.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { SHIFTS } from "./roster-keys.js";
import { toElsewhere, toOwnShift, toShift } from "./roster.view.js";
import { ShiftsRepository, type ShiftRow } from "./shifts.repository.js";

/** A day before and after, so that a night at another wedding counts for the morning here. */
const AROUND_MS = 24 * 60 * 60 * 1000;

/** Whether somebody writes the wedding's roster, and so reads all of it. */
export const writesRoster = (principal: Principal, projectId: string): boolean =>
  can(toPolicyPrincipal(principal), `${SHIFTS}.update`, { projectId });

/**
 * Who is where at a wedding, and when (TW-72, D-409): all of it for those who write it, and for everybody else on the
 * wedding their own times, once they were sent.
 */
@Injectable()
export class Roster {
  constructor(
    private readonly records: WeddingRecords,
    private readonly functions: StandingFunctions,
    private readonly shifts: ShiftsRepository,
    private readonly readers: TeamReaders,
    private readonly config: ConfigService,
  ) {}

  /**
   * By the reader's own right to the wedding: a right to one's own shifts says nothing of which wedding they are at.
   */
  async list(principal: Principal, projectId: string): Promise<WeddingRoster> {
    await this.records.readable(principal, projectId);
    return this.read(principal, projectId);
  }

  /** The page after a change of it. */
  async read(principal: Principal, projectId: string): Promise<WeddingRoster> {
    const [rows, { longestDayHours }] = await Promise.all([
      this.functions.list(projectId),
      this.config.get("wedding_day.roster"),
    ]);
    const page = { functions: rows.map(toDayFunction), longestDayHours };
    if (!writesRoster(principal, projectId)) {
      const own = await this.shifts.own(projectId, staffId(principal));
      return { ...page, shifts: own.map(toOwnShift), people: [], elsewhere: [] };
    }
    const [shifts, people] = await Promise.all([
      this.shifts.list(projectId),
      this.readers.on(projectId, `${SHIFTS}.read`),
    ]);
    const elsewhere = await this.elsewhere(projectId, shifts);
    return { ...page, shifts: shifts.map(toShift), people, elsewhere };
  }

  /** When those on the roster are at other weddings around its days. */
  private async elsewhere(
    projectId: string,
    shifts: readonly ShiftRow[],
  ): Promise<ShiftElsewhere[]> {
    if (shifts.length === 0) return [];
    const starts = shifts.map(({ shiftStart }) => shiftStart.getTime());
    const ends = shifts.map(({ shiftEnd }) => shiftEnd.getTime());
    const span = {
      from: new Date(Math.min(...starts) - AROUND_MS),
      to: new Date(Math.max(...ends) + AROUND_MS),
    };
    const userIds = [...new Set(shifts.map(({ userId }) => userId))];
    return (await this.shifts.elsewhere(projectId, userIds, span)).map(toElsewhere);
  }
}
