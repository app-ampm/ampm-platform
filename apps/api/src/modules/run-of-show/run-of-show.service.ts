import { Injectable } from "@nestjs/common";
import type { FunctionRunOfShow, WeddingRunOfShow } from "@ampm/core";
import { can } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { FunctionProgrammeRepository } from "../functions/function-programme.repository.js";
import { StandingFunctions } from "../functions/standing-functions.service.js";
import type { WeddingFunctionRow } from "../functions/wedding-functions.repository.js";
import { toDayFunction } from "../functions/day-function.view.js";
import { TeamReaders } from "../projects/team-readers.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { ChosenVendors } from "../vendors/options/chosen-vendors.service.js";
import { CuesRepository, type CueRow } from "./cues.repository.js";
import { CUES, VENDOR_CUES } from "./run-of-show-keys.js";
import { toCue, toSent } from "./run-of-show.view.js";
import { SheetsRepository, type SheetRow } from "./sheets.repository.js";

/** What of the sheets somebody reads. */
interface Reading {
  /** Whether they work on the sheet, so that it is theirs to see before it is sent. */
  readonly isWriter: boolean;
  /** A Vendor Coordinator is given the cues of vendors, and no others. */
  readonly isVendorsOnly: boolean;
}

interface Stored {
  readonly cues: readonly CueRow[];
  readonly sent: SheetRow | undefined;
  readonly lines: readonly { readonly id: string }[];
}

/** Whether a function has begun: from then on there is one sheet, for everybody. */
const hasBegun = ({ readinessStatus }: WeddingFunctionRow): boolean =>
  readinessStatus === "live" || readinessStatus === "completed";

function toFunctionRunOfShow(
  row: WeddingFunctionRow,
  { cues, sent, lines }: Stored,
  { isWriter, isVendorsOnly }: Reading,
): FunctionRunOfShow {
  const isLive = hasBegun(row);
  const isTheirs = (cue: { readonly vendor: unknown }): boolean =>
    !isVendorsOnly || cue.vendor !== null;
  const held = sent && toSent(sent);
  const taken = new Set(cues.map(({ programmeItemId }) => programmeItemId));
  return {
    function: toDayFunction(row),
    isLive,
    cues: isWriter || isLive ? cues.map(toCue).filter(isTheirs) : null,
    sent: held ? { ...held, cues: held.cues.filter(isTheirs) } : null,
    programmeLeft: isWriter && !isVendorsOnly ? lines.filter(({ id }) => !taken.has(id)).length : 0,
  };
}

/**
 * The run of show of a wedding's functions (TW-73, D-407): the sheet for those who work on it, and for everybody else on
 * the wedding the version they were sent, until the function begins.
 */
@Injectable()
export class RunOfShow {
  constructor(
    private readonly records: WeddingRecords,
    private readonly functions: StandingFunctions,
    private readonly programme: FunctionProgrammeRepository,
    private readonly cues: CuesRepository,
    private readonly sheets: SheetsRepository,
    private readonly vendors: ChosenVendors,
    private readonly readers: TeamReaders,
  ) {}

  async list(principal: Principal, access: Access, projectId: string): Promise<WeddingRunOfShow> {
    await this.records.require(principal, access, projectId);
    return this.read(principal, projectId);
  }

  /** The page after a change of it. */
  async read(principal: Principal, projectId: string): Promise<WeddingRunOfShow> {
    const holder = toPolicyPrincipal(principal);
    const isWriter = can(holder, `${CUES}.update`, { projectId, fields: VENDOR_CUES });
    const reading = { isWriter, isVendorsOnly: !can(holder, `${CUES}.read`, { projectId }) };
    const [rows, cues, sheets, lines, people, vendors] = await Promise.all([
      this.functions.list(projectId),
      this.cues.list(projectId),
      this.sheets.latest(projectId),
      this.programme.ofWedding(projectId),
      isWriter ? this.readers.on(projectId, `${CUES}.read`) : [],
      isWriter ? this.vendors.on(projectId) : [],
    ]);
    const of = <T extends { readonly functionId: string }>(all: readonly T[], id: string): T[] =>
      all.filter(({ functionId }) => functionId === id);
    return {
      functions: rows.map((row) =>
        toFunctionRunOfShow(
          row,
          { cues: of(cues, row.id), sent: sheets.get(row.id), lines: of(lines, row.id) },
          reading,
        ),
      ),
      people,
      vendors,
    };
  }
}
