import { Injectable } from "@nestjs/common";
import { errors, type GuestHeadcount, type HeadcountNeeds } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { clockTime, isoDay } from "../../db/stored-times.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { functionHeadcountOf } from "./guest-headcount.js";
import { GuestHeadcountRepository } from "./guest-headcount.repository.js";
import { GuestInvitesRepository } from "./guest-invites.repository.js";
import { answersInReach } from "./guest-reach.js";

/** How many people come to each function of a wedding, and what they need (TW-52, D-359). */
@Injectable()
export class GuestHeadcounts {
  constructor(
    private readonly records: WeddingRecords,
    private readonly functions: GuestInvitesRepository,
    private readonly counts: GuestHeadcountRepository,
  ) {}

  async get(principal: Principal, access: Access, projectId: string): Promise<GuestHeadcount> {
    await this.records.require(principal, access, projectId);
    const [functions, answers, totals] = await Promise.all([
      this.functions.functions(projectId),
      this.counts.answers(projectId),
      this.counts.totals(projectId),
    ]);
    return {
      functions: functions.map(({ id, name, functionDate, startTime, functionType }) =>
        functionHeadcountOf(
          {
            id,
            name,
            kind: functionType.typeKey,
            date: isoDay(functionDate),
            startTime: startTime && clockTime(startTime),
          },
          answers,
        ),
      ),
      ...totals,
    };
  }

  /** Whoever may read what guests need still has to read who comes: it says both. */
  async needs(principal: Principal, access: Access, projectId: string): Promise<HeadcountNeeds> {
    await this.records.require(principal, access, projectId);
    if (answersInReach(principal) === null) {
      throw errors.forbidden("You cannot see what guests answered");
    }
    return { guests: await this.counts.needs(projectId) };
  }
}
