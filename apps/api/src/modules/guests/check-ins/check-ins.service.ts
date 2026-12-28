import { Injectable } from "@nestjs/common";
import {
  errors,
  hasItsDayBegun,
  type CheckInList,
  type CheckInRequest,
  type FunctionCheckIns,
  type WeddingCheckIns,
} from "@ampm/core";

import type { FromList } from "../../../common/as-seen.js";
import type { Access } from "../../../common/request-context.js";
import { whenItHappened } from "../../../common/when-it-happened.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { AuditService } from "../../../policy/audit.service.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { startOf } from "../../functions/day-function.view.js";
import { StandingFunctions } from "../../functions/standing-functions.service.js";
import { WeddingFunctionsRepository } from "../../functions/wedding-functions.repository.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { CHECK_IN } from "./check-in-keys.js";
import { CheckInsRepository } from "./check-ins.repository.js";
import { toCheckInHome, toFunctionCheckIns } from "./check-ins.view.js";

/** Which function of which wedding. */
export interface DoorAt {
  readonly projectId: string;
  readonly functionId: string;
}
/** Guests in, or not after all; from a phone's list too (D-413). */
export type CheckingGuestsIn = CheckInRequest & Pick<FromList, "writeDown">;

const NOT_YET = "Guests are checked in from the day of the function on.";
const GONE = "One of them is no longer on the guest list. Look at the list again.";

/**
 * Who is in the room at a function (TW-50, D-422). It stands beside the replies and changes none of them: whoever comes is
 * let in, whatever they answered, and how many of those expected are in is counted when it is asked for.
 */
@Injectable()
export class GuestCheckIns {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly standing: StandingFunctions,
    private readonly functions: WeddingFunctionsRepository,
    private readonly checkIns: CheckInsRepository,
    private readonly audit: AuditService,
  ) {}

  async all(principal: Principal, access: Access, projectId: string): Promise<WeddingCheckIns> {
    await this.records.require(principal, access, projectId);
    const [rows, expected, inside] = await Promise.all([
      this.standing.list(projectId),
      this.checkIns.expected(projectId),
      this.checkIns.inside(projectId),
    ]);
    return { functions: rows.map((row) => toFunctionCheckIns(row, { expected, inside })) };
  }

  /** Everybody who may stand at the door, for a page that finds them without a signal. */
  async list(principal: Principal, access: Access, projectId: string): Promise<CheckInList> {
    await this.records.require(principal, access, projectId);
    return { homes: (await this.checkIns.homes(projectId)).map(toCheckInHome) };
  }

  /** Puts guests in, or takes that back, all of them or none. Pressed twice, the first time stands. */
  async mark(
    principal: Principal,
    access: Access,
    at: DoorAt,
    { guestIds: sent, isIn, happenedAt, writeDown }: CheckingGuestsIn,
  ): Promise<FunctionCheckIns> {
    const { projectId, functionId } = at;
    await this.records.requireOpen(principal, access, projectId);
    const [by, guestIds] = [staffId(principal), [...new Set(sent)]];
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      await writeDown?.(tx);
      const row = await this.standing.requireOne(projectId, functionId, tx);
      const when = whenItHappened(happenedAt, new Date());
      if (isIn && !hasItsDayBegun(startOf(row), when)) throw errors.conflict(NOT_YET);
      const known = await this.checkIns.countOnList({ projectId, guestIds }, tx);
      if (known !== guestIds.length) throw errors.conflict(GONE);
      const inside = await this.checkIns.insideOf({ ...at, guestIds }, tx);
      const changed = guestIds.filter((id) => inside.has(id) !== isIn);
      if (changed.length === 0) return;
      const these = { ...at, guestIds: changed };
      await (isIn
        ? this.checkIns.putIn(these, { by, at: when }, tx)
        : this.checkIns.takeOut(these, by, tx));
      // A phone without a signal sends it later, so the history says when it happened as well (D-413).
      const after = { isIn, guestIds: changed, happenedAt: when.toISOString() };
      const images = { before: { isIn: !isIn }, after };
      const event = { entityType: CHECK_IN, entityId: functionId, projectId } as const;
      await this.audit.record({ action: "update", ...event, ...images }, tx);
    });
    return this.one(at);
  }

  private async one({ projectId, functionId }: DoorAt): Promise<FunctionCheckIns> {
    const [row, expected, inside] = await Promise.all([
      this.functions.find(projectId, functionId),
      this.checkIns.expected(projectId, functionId),
      this.checkIns.inside(projectId, functionId),
    ]);
    if (!row) throw errors.notFound();
    return toFunctionCheckIns(row, { expected, inside });
  }
}
