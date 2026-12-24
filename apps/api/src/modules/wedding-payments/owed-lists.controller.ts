import { Controller, Get, UseGuards } from "@nestjs/common";
import {
  paymentsListQuery,
  type DueBillList,
  type DueMilestoneList,
  type PaymentsListQuery,
} from "@ampm/core";

import { ZodQuery } from "../../common/zod.js";
import { CurrentPrincipal, RequirePermission } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { OwedLists } from "./owed-lists.service.js";

/**
 * What is owed over every wedding the caller reaches (TW-82, D-325), which `milestoneScope` and `billScope` narrow
 * it to: what clients owe AMPM, and what AMPM owes hotels and vendors, never in one answer (A-4).
 */
@Controller("projects-admin")
@UseGuards(WeddingsFeatureGuard)
export class OwedListsController {
  constructor(private readonly lists: OwedLists) {}

  @Get("payment-milestones")
  @RequirePermission("crm.payment_milestones.read", { acrossProjects: true })
  milestones(
    @ZodQuery(paymentsListQuery) query: PaymentsListQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<DueMilestoneList> {
    return this.lists.milestones(principal, query);
  }

  @Get("bills")
  @RequirePermission("budget.invoices_received_vendors_hotels.read", {
    acrossProjects: true,
    sided: true,
  })
  bills(
    @ZodQuery(paymentsListQuery) query: PaymentsListQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<DueBillList> {
    return this.lists.bills(principal, query);
  }
}
