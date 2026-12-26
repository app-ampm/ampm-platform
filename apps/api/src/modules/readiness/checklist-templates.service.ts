import { Injectable } from "@nestjs/common";
import { checklistTemplate, errors, type ChecklistTemplate } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { ChecklistTemplatesRepository } from "./checklist-templates.repository.js";

const ENTITY = "checklist_template";

/** A template as the database holds it, with the id a copy names. */
interface StandingTemplate extends ChecklistTemplate {
  readonly templateId: string;
}

/**
 * AMPM's own lists of checks (D-401): what a function is given before it goes live. The migration planted the ten of the
 * design; the Super Admin changes them under Settings. What a function was given already stays as it is.
 */
@Injectable()
export class ChecklistTemplates {
  constructor(
    private readonly prisma: PrismaService,
    private readonly templates: ChecklistTemplatesRepository,
    private readonly audit: AuditService,
  ) {}

  async read(templateKey: string): Promise<ChecklistTemplate> {
    const { items } = await this.standing(templateKey);
    return { items };
  }

  async standing(templateKey: string): Promise<StandingTemplate> {
    const row = await this.templates.find(templateKey);
    if (!row) throw errors.notFound();
    return { templateId: row.id, ...checklistTemplate.parse({ items: row.itemsJson }) };
  }

  async write(
    principal: Principal,
    templateKey: string,
    { items }: ChecklistTemplate,
  ): Promise<ChecklistTemplate> {
    const { templateId, items: before } = await this.standing(templateKey);
    await this.prisma.$transaction(async (tx) => {
      await this.templates.write(templateId, items, staffId(principal), tx);
      const event = { action: "update", entityType: ENTITY, entityId: templateId } as const;
      await this.audit.record({ ...event, before: { items: before }, after: { items } }, tx);
    });
    return { items };
  }
}
