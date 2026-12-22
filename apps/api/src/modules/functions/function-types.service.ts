import { Injectable } from "@nestjs/common";
import {
  errors,
  functionTypeKeyFor,
  type FunctionTypeCreateRequest,
  type FunctionTypeList,
  type FunctionTypeUpdateRequest,
  type FunctionTypeView,
} from "@ampm/core";

import { changesOf, isChanged } from "../../common/changes.js";
import { PrismaService } from "../../db/prisma.service.js";
import { AuditService, type AuditInput } from "../../policy/audit.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { FunctionTypesRepository, type FunctionTypeRow } from "./function-types.repository.js";

const toView = ({ typeKey, ...row }: FunctionTypeRow): FunctionTypeView => ({
  ...row,
  key: typeKey,
});

/**
 * The kinds of function AMPM plans (TW-93): the Super Admin adds, renames, orders and retires them. A key
 * never changes, so a rename shows on every function of the kind, and a retired kind stays on the functions
 * that have it.
 */
@Injectable()
export class FunctionTypesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly types: FunctionTypesRepository,
    private readonly audit: AuditService,
  ) {}

  async list(): Promise<FunctionTypeList> {
    return { items: (await this.types.list()).map(toView) };
  }

  create({ name }: FunctionTypeCreateRequest, actorId: string): Promise<FunctionTypeView> {
    return this.prisma.$transaction(async (tx) => {
      const typeKey = functionTypeKeyFor(name);
      if (await this.types.keyTaken(typeKey, tx)) {
        throw errors.conflict("There is a kind of function with this name already");
      }
      const sortOrder = await this.types.nextPlace(tx);
      const row = await this.types.create({ typeKey, name, sortOrder }, actorId, tx);
      await this.record({ action: "create", entityId: row.id, after: { typeKey, name } }, tx);
      return toView(row);
    });
  }

  update(
    id: string,
    request: FunctionTypeUpdateRequest,
    actorId: string,
  ): Promise<FunctionTypeView> {
    return this.prisma.$transaction(async (tx) => {
      const stored = await this.types.find(id, tx);
      if (!stored) throw errors.notFound();
      const changes = changesOf<FunctionTypeUpdateRequest>(stored, request);
      if (!isChanged(changes)) return toView(stored);
      const row = await this.types.update(id, changes.after, actorId, tx);
      await this.record({ action: "update", entityId: id, ...changes }, tx);
      return toView(row);
    });
  }

  private async record(
    event: Omit<AuditInput, "entityType">,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await this.audit.record({ entityType: "function_type", ...event }, tx);
  }
}
