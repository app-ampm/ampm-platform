import { Controller, Get, Put, UseGuards } from "@nestjs/common";
import { checklistTemplateRequest, type ChecklistTemplate } from "@ampm/core";

import { ZodBody } from "../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { ChecklistTemplates } from "./checklist-templates.service.js";
import { FUNCTION_TEMPLATE } from "./readiness-keys.js";

/**
 * The checks every function is given (TW-74, under Settings), behind the `wedding_day` switch: read and written with the
 * rights of AMPM's other settings (permission-matrix §5.1).
 */
@Controller("admin/checklists/function-readiness")
@UseGuards(WeddingDayGuard)
export class ChecklistTemplatesController {
  constructor(private readonly templates: ChecklistTemplates) {}

  @Get()
  @RequirePermission("admin.configurations.read")
  read(): Promise<ChecklistTemplate> {
    return this.templates.read(FUNCTION_TEMPLATE);
  }

  @Put()
  @RequirePermission("admin.configurations.update")
  @SelfAudited()
  write(
    @ZodBody(checklistTemplateRequest) body: ChecklistTemplate,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ChecklistTemplate> {
    return this.templates.write(principal, FUNCTION_TEMPLATE, body);
  }
}
