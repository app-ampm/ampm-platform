import { Inject, Injectable } from "@nestjs/common";
import { indiaDay, type RetentionAnswered, type RetentionKind } from "@ampm/core";

import type { Agreed, KeptForATime, RetentionClock } from "../../common/kept-for-a-time.js";
import { AppLogger } from "../../common/logger.service.js";
import { ConfigService } from "../admin/config/config.service.js";
import { KEPT_FOR_A_TIME } from "./retention-kinds.js";
import { type ProposalRow, RetentionRepository, subjectOf } from "./retention.repository.js";

/**
 * Carries out what a Super Admin agreed to (D-395). The yes is written down before anything goes, so one that could not
 * all be done, a store that was away or a server that stopped, stands: it is finished by the next daily run, or by
 * whoever asks again before it.
 */
@Injectable()
export class RetentionErasures {
  constructor(
    private readonly repo: RetentionRepository,
    private readonly config: ConfigService,
    private readonly logger: AppLogger,
    @Inject(KEPT_FOR_A_TIME) private readonly kinds: readonly KeptForATime[],
  ) {}

  async clock(now: Date): Promise<RetentionClock> {
    return { periods: await this.config.get("retention.periods"), today: indiaDay(now) };
  }

  /** `skipped` when nothing of it was due any more: a wedding that moved, or guests who were erased one by one. */
  async carryOut(row: ProposalRow, agreed: Agreed, now: Date): Promise<RetentionAnswered> {
    const { id, kind } = row;
    try {
      const clock = await this.clock(now);
      const count = await this.of(kind).erase(subjectOf(row), clock, agreed);
      await this.repo.finish(id, count, now);
      await this.lapseWith(subjectOf(row), clock);
      return { id, outcome: count > 0 ? "cleared" : "skipped", count };
    } catch (error) {
      this.logger.warn("retention.erasure_failed", { id, kind, error: String(error) });
      return { id, outcome: "failed", count: 0 };
    }
  }

  /** What a yes was given to and is not gone yet; answers how many are left after it. */
  async finishAll(now: Date): Promise<number> {
    let left = 0;
    for (const row of await this.repo.unfinished()) {
      if (row.decidedBy === null || row.decidedAt === null) continue;
      const { outcome } = await this.carryOut(row, { by: row.decidedBy, at: row.decidedAt }, now);
      if (outcome === "failed") left += 1;
    }
    return left;
  }

  /** A wedding's documents go with its guests: what was asked about them needs no answer then. */
  private async lapseWith(subjectId: string, clock: RetentionClock): Promise<void> {
    const over: string[] = [];
    for (const { id, kind } of await this.repo.waitingOf(subjectId, clock.today)) {
      if ((await this.of(kind).due(clock, subjectId)).length === 0) over.push(id);
    }
    await this.repo.lapse(over);
  }

  private of(kind: RetentionKind): KeptForATime {
    const found = this.kinds.find((each) => each.kind === kind);
    if (!found) throw new Error(`nothing looks after ${kind}`);
    return found;
  }
}
