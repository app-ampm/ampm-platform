import { Injectable } from "@nestjs/common";
import type { ChecklistTemplateItem } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

/** Queries on `checklist_templates`, AMPM's own and no wedding's. */
@Injectable()
export class ChecklistTemplatesRepository {
  constructor(private readonly prisma: PrismaService) {}

  find(templateKey: string): Promise<{ id: string; itemsJson: Prisma.JsonValue } | null> {
    return this.prisma.checklistTemplate.findFirst({
      where: { templateKey, deletedAt: null },
      select: { id: true, itemsJson: true },
    });
  }

  async write(
    id: string,
    items: readonly ChecklistTemplateItem[],
    updatedBy: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const data = { itemsJson: [...items], updatedBy };
    await tx.checklistTemplate.update({ where: { id }, data });
  }
}
