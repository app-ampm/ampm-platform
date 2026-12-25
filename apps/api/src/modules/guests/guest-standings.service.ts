import { Injectable } from "@nestjs/common";
import type { FunctionHeadcount, GuestHeadcount } from "@ampm/core";

import { functionHeadcountOf, toCountedFunction, type AnswerCount } from "./guest-headcount.js";
import { GuestHeadcountRepository } from "./guest-headcount.repository.js";
import { GuestInvitesRepository } from "./guest-invites.repository.js";

export interface FunctionStanding {
  readonly projectId: string;
  readonly headcount: FunctionHeadcount;
}

/** How the guests of a wedding, or of several, answered: for the headcount, a menu and a report (§5.16, D-377). */
@Injectable()
export class GuestStandings {
  constructor(
    private readonly invites: GuestInvitesRepository,
    private readonly counts: GuestHeadcountRepository,
  ) {}

  /** Every function of a wedding that goes ahead with its numbers, the soonest first. */
  async onWedding(projectId: string): Promise<FunctionHeadcount[]> {
    const [functions, answers] = await Promise.all([
      this.invites.functions(projectId),
      this.counts.answers([projectId]),
    ]);
    return functions.map((fn) => functionHeadcountOf(toCountedFunction(fn), answers));
  }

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
