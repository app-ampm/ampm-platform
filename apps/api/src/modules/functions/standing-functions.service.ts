import { Injectable } from "@nestjs/common";
import { errors } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import {
  WeddingFunctionsRepository,
  type FunctionOnWedding,
  type WeddingFunctionRow,
} from "./wedding-functions.repository.js";
import { FUNCTION_CANCELLED } from "./wedding-functions.service.js";

/** The functions of a wedding that go ahead, for whatever is laid out for the day (phase 4). */
@Injectable()
export class StandingFunctions {
  constructor(private readonly functions: WeddingFunctionsRepository) {}

  /** Those that are not cancelled, in the order of the wedding. */
  async list(projectId: string, tx?: Prisma.TransactionClient): Promise<WeddingFunctionRow[]> {
    const rows = await this.functions.list(projectId, tx);
    return rows.filter(({ status }) => status !== "cancelled");
  }

  /** The first `most` at these weddings, one wedding after the other. */
  onWeddings(projectIds: readonly string[], most: number): Promise<FunctionOnWedding[]> {
    return this.functions.onWeddings(projectIds, most);
  }

  /** One of them, for something new on it. */
  async requireOne(
    projectId: string,
    functionId: string,
    tx: Prisma.TransactionClient,
  ): Promise<WeddingFunctionRow> {
    const row = await this.functions.find(projectId, functionId, tx);
    if (!row) throw errors.notFound();
    if (row.status === "cancelled") throw errors.conflict(FUNCTION_CANCELLED);
    return row;
  }
}
