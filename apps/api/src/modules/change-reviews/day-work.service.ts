import { Injectable } from "@nestjs/common";

import type { Prisma } from "../../generated/prisma/client.js";
import { ProductionWork } from "../production/production-work.service.js";
import { ChecksRepository } from "../readiness/checks.repository.js";
import { ShiftsRepository } from "../roster/shifts.repository.js";
import { CuesRepository } from "../run-of-show/cues.repository.js";
import type { TouchedWork } from "./touched-work.types.js";

type Tx = Prisma.TransactionClient;

/** "3 acts and 12 things", leaving out what there is none of. */
const stagedOf = (acts: number, things: number): string =>
  [
    ...(acts > 0 ? [`${acts} ${acts === 1 ? "act" : "acts"}`] : []),
    ...(things > 0 ? [`${things} ${things === 1 ? "thing" : "things"}`] : []),
  ].join(" and ");

/**
 * What a large change touches of the wedding day itself (phase 4): what is laid out for one day and one place, function
 * by function. Whoever runs the wedding looks again, for none of it is one person's.
 */
@Injectable()
export class DayWork {
  constructor(
    private readonly checks: ChecksRepository,
    private readonly production: ProductionWork,
    private readonly cues: CuesRepository,
    private readonly shifts: ShiftsRepository,
  ) {}

  /** Of one function, or of every one that is still to come. */
  async touched(projectId: string, functionId: string | null, tx: Tx): Promise<TouchedWork[]> {
    return [
      ...(await this.functionChecks(projectId, functionId, tx)),
      ...(await this.stages(projectId, functionId, tx)),
      ...(await this.runsOfShow(projectId, functionId, tx)),
      ...(await this.staffing(projectId, functionId, tx)),
    ];
  }

  /** A permit, a sound check or a weather plan is for one day and one place (D-402). */
  private async functionChecks(
    projectId: string,
    functionId: string | null,
    tx: Tx,
  ): Promise<TouchedWork[]> {
    const rows = await this.checks.standing(projectId, functionId, tx);
    return rows.map(({ functionName, checks }) => ({
      ownerId: null,
      title: `Checks: ${checks} before the ${functionName}`,
    }));
  }

  /** Who performs is booked for one evening, and a stage measured for one lawn (D-405). */
  private async stages(
    projectId: string,
    functionId: string | null,
    tx: Tx,
  ): Promise<TouchedWork[]> {
    const rows = await this.production.standing(projectId, functionId, tx);
    return rows.map(({ functionName, acts, things }) => ({
      ownerId: null,
      title: `Stage of the ${functionName}: ${stagedOf(acts, things)}`,
    }));
  }

  /** Every cue has its own day and time, and none moves by itself (AC-29.2, D-407). */
  private async runsOfShow(
    projectId: string,
    functionId: string | null,
    tx: Tx,
  ): Promise<TouchedWork[]> {
    const rows = await this.cues.standing(projectId, functionId, tx);
    return rows.map(({ functionName, cues }) => ({
      ownerId: null,
      title: `Run of show of the ${functionName}: ${cues} ${cues === 1 ? "moment" : "moments"}`,
    }));
  }

  /** Somebody is there from when to when, and has been told so (D-409). */
  private async staffing(
    projectId: string,
    functionId: string | null,
    tx: Tx,
  ): Promise<TouchedWork[]> {
    const rows = await this.shifts.standing(projectId, functionId, tx);
    return rows.map(({ functionName, shifts }) => ({
      ownerId: null,
      title: `Roster of the ${functionName ?? "whole wedding"}: ${shifts} ${shifts === 1 ? "shift" : "shifts"}`,
    }));
  }
}
