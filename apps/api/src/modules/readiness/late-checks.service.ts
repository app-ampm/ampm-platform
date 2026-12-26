import { Injectable } from "@nestjs/common";
import { isWeddingDayOn, type LateChecks } from "@ampm/core";
import { can } from "@ampm/policy";

import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { ConfigService } from "../admin/config/config.service.js";
import { ChecksRepository, type OpenCheckRow } from "./checks.repository.js";
import { startOf } from "../functions/day-function.view.js";
import { dueOf } from "./checks.view.js";
import { CHECKS } from "./readiness-keys.js";

type Late = LateChecks["oldest"];

/** One check that is late, with the wedding it is of; null for one that is not. */
function lateOne(
  { title, checklist, ...due }: OpenCheckRow,
  now: string,
): (Late & { readonly projectId: string }) | null {
  const { projectId, weddingFunction } = checklist;
  if (!weddingFunction) return null;
  const dueAt = dueOf(due, startOf(weddingFunction));
  if (dueAt === null || dueAt >= now) return null;
  return { projectId, title, function: weddingFunction.name, dueAt };
}

/**
 * The checks nobody finished in time (AC-29.4, D-401), of the weddings this person may read them on: how many, and the one
 * that has waited longest. Null while the wedding day is switched off.
 */
@Injectable()
export class LateCheckReads {
  constructor(
    private readonly checks: ChecksRepository,
    private readonly config: ConfigService,
  ) {}

  async on(
    principal: Principal,
    projectIds: readonly string[],
    now: Date,
  ): Promise<ReadonlyMap<string, LateChecks> | null> {
    if (!isWeddingDayOn(await this.config.get("feature.flags"))) return null;
    const caller = toPolicyPrincipal(principal);
    const read = projectIds.filter((projectId) => can(caller, `${CHECKS}.read`, { projectId }));
    const rows = read.length > 0 ? await this.checks.open(read, now) : [];
    const late = new Map<string, LateChecks>();
    for (const row of rows) {
      const one = lateOne(row, now.toISOString());
      if (!one) continue;
      const { projectId, ...found } = one;
      const known = late.get(projectId);
      const oldest = known && known.oldest.dueAt <= found.dueAt ? known.oldest : found;
      late.set(projectId, { count: (known?.count ?? 0) + 1, oldest });
    }
    return late;
  }
}
