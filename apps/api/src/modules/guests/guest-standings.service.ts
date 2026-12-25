import { Injectable } from "@nestjs/common";
import type { FunctionHeadcount, GuestHeadcount } from "@ampm/core";

import { functionHeadcountOf, toCountedFunction, type AnswerCount } from "./guest-headcount.js";
import { GuestHeadcountRepository } from "./guest-headcount.repository.js";
import { GuestInvitesRepository } from "./guest-invites.repository.js";

export interface FunctionStanding {
  readonly projectId: string;
  readonly headcount: FunctionHeadcount;
}

/** How the guests of several weddings answered, for a report over them (§5.16, D-377). */
@Injectable()
export class GuestStandings {
  constructor(
    private readonly invites: GuestInvitesRepository,
    private readonly counts: GuestHeadcountRepository,
  ) {}

  /** The first `most` functions of these weddings, one wedding after the other, each with its numbers. */
  async functions(projectIds: readonly string[], most: number): Promise<FunctionStanding[]> {
    const functions = await this.invites.onWeddings(projectIds, most);
    const on = [...new Set(functions.map(({ projectId }) => projectId))];
    const answers = new Map<string, AnswerCount[]>(functions.map(({ id }) => [id, []]));
    for (const answer of await this.counts.answers(on))
      answers.get(answer.functionId)?.push(answer);
    return functions.map(({ projectId, ...fn }) => ({
      projectId,
      headcount: functionHeadcountOf(toCountedFunction(fn), answers.get(fn.id) ?? []),
    }));
  }

  /** Everybody asked to anything on these weddings, and the households they are in, each once. */
  totals(projectIds: readonly string[]): Promise<Pick<GuestHeadcount, "people" | "households">> {
    return this.counts.totals(projectIds);
  }
}
