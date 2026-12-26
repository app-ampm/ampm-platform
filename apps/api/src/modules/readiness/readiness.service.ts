import { Injectable } from "@nestjs/common";
import { errors, type ReadinessStartRequest, type WeddingReadiness } from "@ampm/core";
import { can } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import {
  WeddingFunctionsRepository,
  type WeddingFunctionRow,
} from "../functions/wedding-functions.repository.js";
import { TeamReaders } from "../projects/team-readers.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { ChecklistTemplates } from "./checklist-templates.service.js";
import { ChecksRepository } from "./checks.repository.js";
import { fromTemplate, toFunctionChecks } from "./checks.view.js";
import { FunctionStanding } from "./function-standing.service.js";
import { CHECKS, FUNCTION_TEMPLATE } from "./readiness-keys.js";

const standing = (rows: readonly WeddingFunctionRow[]): WeddingFunctionRow[] =>
  rows.filter(({ status }) => status !== "cancelled");

/**
 * How ready a wedding's functions are (TW-74, D-401): each with its checks, in the order of the wedding. A function is
 * given its checks from AMPM's template once, by whoever runs the wedding; from then on they are the wedding's own, so an
 * edit of the template reaches the functions that come after it.
 */
@Injectable()
export class Readiness {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly functions: WeddingFunctionsRepository,
    private readonly checks: ChecksRepository,
    private readonly templates: ChecklistTemplates,
    private readonly standing: FunctionStanding,
    private readonly readers: TeamReaders,
    private readonly audit: AuditService,
  ) {}

  async list(principal: Principal, access: Access, projectId: string): Promise<WeddingReadiness> {
    await this.records.require(principal, access, projectId);
    return this.read(principal, projectId);
  }

  /** Gives these functions their checks, or every one that has none; one that has some keeps them. */
  async start(
    principal: Principal,
    access: Access,
    projectId: string,
    { functionIds }: ReadinessStartRequest,
  ): Promise<WeddingReadiness> {
    await this.records.requireOpen(principal, access, projectId);
    const rows = standing(await this.functions.list(projectId));
    const asked = functionIds ? rows.filter(({ id }) => functionIds.includes(id)) : rows;
    if (functionIds && asked.length < new Set(functionIds).size) throw errors.notFound();
    const { templateId, items } = await this.templates.standing(FUNCTION_TEMPLATE);
    if (items.length === 0) throw errors.conflict("There are no checks in Settings yet");
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const started = await this.checks.byFunction(projectId, tx);
      for (const { id: functionId } of asked.filter(({ id }) => !started.has(id))) {
        const at = { projectId, functionId };
        const actorId = staffId(principal);
        const given = items.map(fromTemplate);
        const id = await this.checks.start({ ...at, templateId }, given, actorId, tx);
        await this.standing.settle(at, tx);
        const after = { functionId, checks: items.map(({ title }) => title) };
        const event = { action: "create", entityType: "checklist", entityId: id } as const;
        await this.audit.record({ ...event, projectId, after }, tx);
      }
    });
    return this.read(principal, projectId);
  }

  /** The page after a change of one of them. */
  async read(principal: Principal, projectId: string): Promise<WeddingReadiness> {
    const givesOut = can(toPolicyPrincipal(principal), `${CHECKS}.create`, { projectId });
    const [rows, byFunction, people] = await Promise.all([
      this.functions.list(projectId),
      this.checks.byFunction(projectId),
      givesOut ? this.readers.on(projectId, `${CHECKS}.read`) : [],
    ]);
    const functions = standing(rows).map((row) => toFunctionChecks(row, byFunction.get(row.id)));
    return { functions, people };
  }
}
