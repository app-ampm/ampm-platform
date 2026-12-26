import { Injectable } from "@nestjs/common";
import { isCheckMet, isExcepted } from "@ampm/core";

import { ChecksRepository, type StandingCheckRow } from "./checks.repository.js";

/** Where the required checks of a function stand. */
export interface CheckCounts {
  readonly total: number;
  /** Those that hold nothing up: done, left out, or excepted for now. */
  readonly met: number;
  readonly stuck: number;
}

export const NO_CHECKS: CheckCounts = { total: 0, met: 0, stuck: 0 };

function counted(rows: readonly StandingCheckRow[], now: Date): CheckCounts {
  const checks = rows.map(({ status, exceptionStatus, exceptionUntil: until }) => {
    const exception =
      exceptionStatus && until ? { status: exceptionStatus, until: until.toISOString() } : null;
    return { status, isExcepted: isExcepted(exception, now) };
  });
  return {
    total: checks.length,
    met: checks.filter(isCheckMet).length,
    stuck: checks.filter((check) => check.status === "blocked" && !check.isExcepted).length,
  };
}

/**
 * How far the checks of the functions of some weddings are, for the report of how functions are run (TW-83, D-430). The
 * caller has shown that it reaches those weddings by the report's own right. A function without checks is not in it.
 */
@Injectable()
export class CheckStandings {
  constructor(private readonly checks: ChecksRepository) {}

  async on(projectIds: readonly string[], now: Date): Promise<ReadonlyMap<string, CheckCounts>> {
    const lists = await this.checks.required(projectIds);
    return new Map(
      lists.flatMap(({ functionId, items }) =>
        functionId ? [[functionId, counted(items, now)]] : [],
      ),
    );
  }
}
