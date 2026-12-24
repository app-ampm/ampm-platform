import { Injectable } from "@nestjs/common";
import {
  errors,
  timesFault,
  type FunctionProgramme,
  type ProgrammeItemCreateRequest,
  type ProgrammeItemUpdateRequest,
} from "@ampm/core";
import { can } from "@ampm/policy";

import { changesOf, isChanged, type Changes } from "../../common/changes.js";
import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService, type AuditInput } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import {
  FunctionProgrammeRepository,
  type ProgrammeItemRow,
} from "./function-programme.repository.js";
import { lineAsSent, toLineData, toLinePatch, toProgramme } from "./function-programme.view.js";
import { WeddingFunctionsRepository } from "./wedding-functions.repository.js";
import { WeddingFunctionsService } from "./wedding-functions.service.js";

const SHARE = "functions.programme_items.share";

/** The function a programme belongs to, on its wedding. */
export interface ProgrammeOf {
  readonly projectId: string;
  readonly functionId: string;
}

/** One write to a programme, inside the transaction that holds its wedding. */
interface ProgrammeWrite extends ProgrammeOf {
  readonly actorId: string;
  readonly tx: Prisma.TransactionClient;
}

/**
 * A function's programme (TW-35, AC-07.3): what happens and when, line by line, each one shared with the
 * family or kept by the team. Sharing is a right of its own (§5.6 "S"): Hospitality writes lines and does not
 * share them, so theirs start as the team's own. Every write answers with the programme as it then stands.
 */
@Injectable()
export class FunctionProgrammeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly functions: WeddingFunctionsService,
    private readonly functionRows: WeddingFunctionsRepository,
    private readonly programme: FunctionProgrammeRepository,
    private readonly audit: AuditService,
  ) {}

  async list(principal: Principal, access: Access, of: ProgrammeOf): Promise<FunctionProgramme> {
    await this.records.require(principal, access, of.projectId);
    return this.view(of);
  }

  async add(
    principal: Principal,
    access: Access,
    of: ProgrammeOf,
    request: ProgrammeItemCreateRequest,
  ): Promise<FunctionProgramme> {
    await this.records.requireOpen(principal, access, of.projectId);
    const mayShare = this.mayShare(principal, of);
    const isShared = request.clientVisible ?? mayShare;
    if (isShared && !mayShare) throw notTheirsToShare();
    return this.write(principal, of, async (write) => {
      const data = toLineData(request, isShared);
      const id = await this.programme.create(of.functionId, data, write.actorId, write.tx);
      const after = { ...request, functionId: of.functionId, clientVisible: isShared };
      await this.record(write, { action: "create", entityId: id, after });
    });
  }

  async update(
    principal: Principal,
    access: Access,
    { itemId, ...of }: ProgrammeOf & { readonly itemId: string },
    request: ProgrammeItemUpdateRequest,
  ): Promise<FunctionProgramme> {
    await this.records.requireOpen(principal, access, of.projectId);
    const mayShare = this.mayShare(principal, of);
    return this.write(principal, of, async (write) => {
      const sent = lineAsSent(await this.requireLine(write, itemId));
      const changes: Changes<ProgrammeItemUpdateRequest> = changesOf(sent, request);
      if (!isChanged(changes)) return;
      const { after } = changes;
      if (after.clientVisible !== undefined && !mayShare) throw notTheirsToShare();
      const { startTime, endTime } = { ...sent, ...after };
      const fault = timesFault(startTime, endTime);
      if (fault) throw errors.validation([fault]);
      await this.programme.update(itemId, toLinePatch(after), write.actorId, write.tx);
      const action = after.clientVisible === true ? "share" : "update";
      await this.record(write, { action, entityId: itemId, ...changes });
    });
  }

  async remove(
    principal: Principal,
    access: Access,
    { itemId, ...of }: ProgrammeOf & { readonly itemId: string },
  ): Promise<FunctionProgramme> {
    await this.records.requireOpen(principal, access, of.projectId);
    return this.write(principal, of, async (write) => {
      const { title } = await this.requireLine(write, itemId);
      await this.programme.update(itemId, { deletedAt: new Date() }, write.actorId, write.tx);
      await this.record(write, { action: "delete", entityId: itemId, before: { title } });
    });
  }

  private mayShare(principal: Principal, { projectId }: ProgrammeOf): boolean {
    return can(toPolicyPrincipal(principal), SHARE, { projectId });
  }

  /** One change of a programme whose function still stands, and the programme after it. */
  private async write(
    principal: Principal,
    of: ProgrammeOf,
    change: (write: ProgrammeWrite) => Promise<void>,
  ): Promise<FunctionProgramme> {
    const { projectId, functionId } = of;
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      await this.functions.requireStanding({ projectId, tx }, functionId);
      await change({ ...of, actorId: staffId(principal), tx });
    });
    return this.view(of);
  }

  private async view({ projectId, functionId }: ProgrammeOf): Promise<FunctionProgramme> {
    const row = await this.functionRows.find(projectId, functionId);
    if (!row) throw errors.notFound();
    return { items: toProgramme(await this.programme.list(functionId), row.startTime) };
  }

  private async requireLine(
    { functionId, tx }: ProgrammeWrite,
    id: string,
  ): Promise<ProgrammeItemRow> {
    const row = await this.programme.find(functionId, id, tx);
    if (!row) throw errors.notFound();
    return row;
  }

  private async record(
    { projectId, tx }: ProgrammeWrite,
    event: Omit<AuditInput, "entityType" | "projectId">,
  ): Promise<void> {
    await this.audit.record({ entityType: "function_programme_item", projectId, ...event }, tx);
  }
}

const notTheirsToShare = () =>
  errors.forbidden("Only the wedding's Project Manager or a Super Admin can share a line");
