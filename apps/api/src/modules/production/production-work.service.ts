import { Injectable } from "@nestjs/common";

import type { Prisma } from "../../generated/prisma/client.js";
import { WeddingFunctionsRepository } from "../functions/wedding-functions.repository.js";
import { ArtistsRepository } from "./artists.repository.js";
import { ProductionItemsRepository } from "./production-items.repository.js";

/** What of a function's stage a new day or place reaches. */
export interface StagedFunction {
  readonly functionName: string;
  readonly acts: number;
  readonly things: number;
}

/** The acts and things a large change of a wedding touches (D-327, D-405), function by function. */
@Injectable()
export class ProductionWork {
  constructor(
    private readonly functions: WeddingFunctionsRepository,
    private readonly artists: ArtistsRepository,
    private readonly items: ProductionItemsRepository,
  ) {}

  async standing(
    projectId: string,
    functionId: string | null,
    tx: Prisma.TransactionClient,
  ): Promise<StagedFunction[]> {
    const acts = await this.artists.standing(projectId, functionId, tx);
    const things = await this.items.standing(projectId, functionId, tx);
    if (acts.length + things.length === 0) return [];
    const countOf = (rows: typeof acts, id: string) =>
      rows.find((row) => row.functionId === id)?.count ?? 0;
    const functions = await this.functions.list(projectId, tx);
    return functions
      .map(({ id, name }) => ({
        functionName: name,
        acts: countOf(acts, id),
        things: countOf(things, id),
      }))
      .filter((row) => row.acts + row.things > 0);
  }
}
