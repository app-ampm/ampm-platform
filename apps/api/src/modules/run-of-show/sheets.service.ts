import { Injectable } from "@nestjs/common";
import {
  cueChanges,
  cuesToShift,
  errors,
  MAX_CUES,
  momentInFunction,
  type CueShiftRequest,
  type WeddingRunOfShow,
} from "@ampm/core";

import { ChangedMeanwhile, type FromList } from "../../common/as-seen.js";
import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { clockTime } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import {
  FunctionProgrammeRepository,
  type ProgrammeItemRow,
} from "../functions/function-programme.repository.js";
import { StandingFunctions } from "../functions/standing-functions.service.js";
import type { WeddingFunctionRow } from "../functions/wedding-functions.repository.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { startOf } from "../functions/day-function.view.js";
import { CuesRepository, type CueData, type CueRow, type SheetAt } from "./cues.repository.js";
import { nextSequence, TOO_MANY_CUES } from "./cues.service.js";
import { CUE, SHEET } from "./run-of-show-keys.js";
import { RunOfShowNotices } from "./run-of-show-notices.js";
import { RunOfShow } from "./run-of-show.service.js";
import { toSent, toSentCue } from "./run-of-show.view.js";
import { SheetsRepository } from "./sheets.repository.js";

type Tx = Prisma.TransactionClient;
/** What is done with a whole sheet, while its wedding is held. */
type SheetWork = (sheet: CueRow[], row: WeddingFunctionRow, tx: Tx) => Promise<void>;

const MINUTE_MS = 60_000;
const later = (moment: Date, minutes: number): Date =>
  new Date(moment.getTime() + minutes * MINUTE_MS);

/** A line of the programme as a cue: the same words, at its moment of the evening. */
function fromLine(line: ProgrammeItemRow, row: WeddingFunctionRow): CueData {
  const start = startOf(row);
  const plannedStart = momentInFunction(start, clockTime(line.startTime));
  const end = line.endTime && momentInFunction(start, clockTime(line.endTime));
  return {
    cue: line.title,
    notes: line.description,
    plannedStart,
    // A line that runs past where the day turns would end before it starts: its end is left to be written.
    plannedEnd: end && end >= plannedStart ? end : null,
    programmeItemId: line.id,
  };
}

/** The times moved, from a page or from a phone's list. */
export type CueShift = CueShiftRequest & Pick<FromList, "writeDown">;

/** Two who press "5 min late" at once mean the same five minutes: the second is told that it is done (D-420). */
function assertStartsAt({ plannedStart }: CueRow, seen: string): void {
  if (plannedStart.getTime() === Date.parse(seen)) return;
  throw new ChangedMeanwhile(plannedStart.toISOString(), "Somebody moved the times meanwhile");
}

/** What is done with a function's sheet as a whole (TW-73, D-407). */
@Injectable()
export class Sheets {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly functions: StandingFunctions,
    private readonly programme: FunctionProgrammeRepository,
    private readonly cues: CuesRepository,
    private readonly sheets: SheetsRepository,
    private readonly runOfShow: RunOfShow,
    private readonly notices: RunOfShowNotices,
    private readonly audit: AuditService,
  ) {}

  /** Puts the lines of the programme on it that are not there yet. */
  async takeProgramme(
    principal: Principal,
    access: Access,
    at: SheetAt,
  ): Promise<WeddingRunOfShow> {
    await this.write(principal, access, at, async (sheet, row, tx) => {
      const taken = new Set(sheet.map(({ programmeItemId }) => programmeItemId));
      const lines = await this.programme.list(at.functionId);
      const missing = lines.filter(({ id }) => !taken.has(id));
      if (sheet.length + missing.length > MAX_CUES) throw errors.conflict(TOO_MANY_CUES);
      let sequence = nextSequence(sheet);
      for (const line of missing) {
        const cue = fromLine(line, row);
        const id = await this.cues.add({ ...at, sequence }, cue, staffId(principal), tx);
        sequence += 1;
        const event = { action: "create", entityType: CUE, entityId: id } as const;
        const after = { functionId: at.functionId, title: cue.cue, fromProgramme: true };
        await this.audit.record({ ...event, projectId: at.projectId, after }, tx);
      }
    });
    return this.runOfShow.read(principal, at.projectId);
  }

  /** Moves what is still to come, from one cue on or all of it: five minutes late, or to another day. */
  async shift(
    principal: Principal,
    access: Access,
    at: SheetAt,
    { minutes, fromCueId, seen, writeDown }: CueShift,
  ): Promise<WeddingRunOfShow> {
    await this.write(principal, access, at, async (sheet, _row, tx) => {
      await writeDown?.(tx);
      const from = sheet.find(({ id }) => id === fromCueId);
      if (fromCueId !== null && !from) throw errors.notFound();
      if (from && seen !== null) assertStartsAt(from, seen);
      const coming = cuesToShift(sheet, { fromCueId });
      if (coming.length === 0) throw errors.conflict("Nothing on it is still to come");
      for (const { id, plannedStart, plannedEnd } of coming) {
        const patch = {
          plannedStart: later(plannedStart, minutes),
          plannedEnd: plannedEnd && later(plannedEnd, minutes),
        };
        await this.cues.update(id, patch, staffId(principal), tx);
      }
      const event = { action: "update", entityType: "function", entityId: at.functionId };
      const after = { cuesMoved: coming.length, minutes, fromCueId };
      await this.audit.record({ ...event, action: "update", projectId: at.projectId, after }, tx);
    });
    return this.runOfShow.read(principal, at.projectId);
  }

  /** Keeps the sheet as the next version and tells the crew there is one. */
  async send(principal: Principal, access: Access, at: SheetAt): Promise<WeddingRunOfShow> {
    const { projectId, functionId } = at;
    await this.write(principal, access, at, async (sheet, _row, tx) => {
      if (sheet.length === 0) throw errors.conflict("There is nothing on it to send yet");
      const cues = sheet.map(toSentCue);
      const last = await this.sheets.last(functionId, tx);
      if (last && cueChanges(toSent(last).cues, cues).length === 0) {
        throw errors.conflict(`The crew has this already, as version ${last.version}`);
      }
      const version = (last?.version ?? 0) + 1;
      const id = await this.sheets.add(at, { version, cues }, staffId(principal), tx);
      const event = { action: "share", entityType: SHEET, entityId: id } as const;
      const after = { functionId, version, cues: cues.length };
      await this.audit.record({ ...event, projectId, after }, tx);
    });
    await this.notices.sent(projectId, staffId(principal));
    return this.runOfShow.read(principal, projectId);
  }

  private async write(
    principal: Principal,
    access: Access,
    at: SheetAt,
    work: SheetWork,
  ): Promise<void> {
    const { projectId, functionId } = at;
    await this.records.requireOpen(principal, access, projectId);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const row = await this.functions.requireOne(projectId, functionId, tx);
      await work(await this.cues.sheet(at, tx), row, tx);
    });
  }
}
