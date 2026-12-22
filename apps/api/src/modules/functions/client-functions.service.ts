import { Injectable } from "@nestjs/common";
import { errors, type ClientFunctionDetail, type ClientFunctionList } from "@ampm/core";

import type { Principal } from "../../policy/principal.types.js";
import { ClientWeddingsService } from "../projects/client-weddings.service.js";
import { FunctionProgrammeRepository } from "./function-programme.repository.js";
import { toClientProgramme } from "./function-programme.view.js";
import { WeddingFunctionsRepository } from "./wedding-functions.repository.js";
import { toClientFunction } from "./wedding-functions.view.js";

/**
 * A family's own functions (CP-22, CP-23): every one of their wedding, a cancelled one with its date
 * (AC-07.4), and only the lines of a programme AMPM has shared (AC-07.3). The lines kept back are never
 * read, let alone sent.
 */
@Injectable()
export class ClientFunctionsService {
  constructor(
    private readonly weddings: ClientWeddingsService,
    private readonly functions: WeddingFunctionsRepository,
    private readonly programme: FunctionProgrammeRepository,
  ) {}

  async list(principal: Principal, projectId: string): Promise<ClientFunctionList> {
    await this.weddings.requireOwn(principal, projectId);
    return { items: (await this.functions.list(projectId)).map(toClientFunction) };
  }

  async get(principal: Principal, projectId: string, id: string): Promise<ClientFunctionDetail> {
    await this.weddings.requireOwn(principal, projectId);
    const row = await this.functions.find(projectId, id);
    if (!row) throw errors.notFound();
    const lines = await this.programme.shared(id);
    return { ...toClientFunction(row), programme: toClientProgramme(lines, row.startTime) };
  }
}
