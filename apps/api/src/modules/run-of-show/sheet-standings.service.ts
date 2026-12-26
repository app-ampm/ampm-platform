import { Injectable } from "@nestjs/common";
import { cueChanges, type FunctionReportRow } from "@ampm/core";

import { CuesRepository } from "./cues.repository.js";
import { toSent, toSentCue } from "./run-of-show.view.js";
import { SheetsRepository } from "./sheets.repository.js";

/** Where the run of show of a function stands. */
export type SheetStanding = Pick<FunctionReportRow, "cues" | "sent">;

export const NO_SHEET: SheetStanding = { cues: { total: 0, done: 0, skipped: 0 }, sent: null };

/** A function, and whether it has begun: from then on there is one sheet, for everybody. */
export interface SheetAsked {
  readonly id: string;
  readonly hasBegun: boolean;
}

/**
 * How the runs of show of some functions stand, for the report of how functions are run (TW-83, D-430): counts, and which
 * version the crew holds. The caller has shown that it reaches those functions by the report's own right.
 */
@Injectable()
export class SheetStandings {
  constructor(
    private readonly cues: CuesRepository,
    private readonly sheets: SheetsRepository,
  ) {}

  async of(functions: readonly SheetAsked[]): Promise<ReadonlyMap<string, SheetStanding>> {
    const ids = functions.map(({ id }) => id);
    const [counts, sent] = await Promise.all([this.cues.counts(ids), this.sheets.sentOf(ids)]);
    const behind = await this.behind(
      functions.filter(({ id, hasBegun }) => !hasBegun && sent.has(id)),
    );
    return new Map(
      ids.map((id): [string, SheetStanding] => {
        const last = sent.get(id);
        const at = last?.sentAt.toISOString();
        return [
          id,
          {
            cues: counts.get(id) ?? NO_SHEET.cues,
            sent: last && at ? { version: last.version, at, isBehind: behind.has(id) } : null,
          },
        ];
      }),
    );
  }

  /** Those whose sheet says something else than the crew was sent, as the page itself tells it. */
  private async behind(functions: readonly SheetAsked[]): Promise<ReadonlySet<string>> {
    const ids = functions.map(({ id }) => id);
    const [cues, sheets] = await Promise.all([this.cues.ofEach(ids), this.sheets.lastOf(ids)]);
    const changed = sheets.filter((sheet) => {
      const now = cues.filter(({ functionId }) => functionId === sheet.functionId);
      return cueChanges(toSent(sheet).cues, now.map(toSentCue)).length > 0;
    });
    return new Set(changed.map(({ functionId }) => functionId));
  }
}
