import { Controller, Get, HttpCode, Post } from "@nestjs/common";
import {
  reconciliationItemsQuery,
  reconciliationResolveRequest,
  uuid,
  type ReconciliationItemPage,
  type ReconciliationItemView,
  type ReconciliationItemsQuery,
  type ReconciliationResolveRequest,
  type ReconciliationRunResult,
  type ReconciliationSummary,
} from "@ampm/core";
import { z } from "zod";

import { ZodBody, ZodParams, ZodQuery } from "../../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../../policy/decorators.js";
import { type Principal, staffId } from "../../../policy/principal.types.js";
import { ReconciliationService } from "./reconciliation.service.js";

const idParam = z.object({ id: uuid });
type IdParam = z.infer<typeof idParam>;

/**
 * TW-80 reconciliation (D-239). Reading it is the ledger's key (`crm.payments.read`: Finance and the
 * Super Admin, permission-matrix §5.2); resolving an item and running now are the inbound payments'
 * update, which only they hold.
 */
@Controller("crm/reconciliation")
export class ReconciliationController {
  constructor(private readonly reconciliation: ReconciliationService) {}

  @Get()
  @RequirePermission("crm.payments.read")
  summary(): Promise<ReconciliationSummary> {
    return this.reconciliation.summary();
  }

  @Get("items")
  @RequirePermission("crm.payments.read")
  list(
    @ZodQuery(reconciliationItemsQuery) query: ReconciliationItemsQuery,
  ): Promise<ReconciliationItemPage> {
    return this.reconciliation.list(query);
  }

  @Post("items/:id/resolve")
  @RequirePermission("crm.payments_inbound.update")
  @HttpCode(200)
  @SelfAudited()
  resolve(
    @ZodParams(idParam) params: IdParam,
    @ZodBody(reconciliationResolveRequest) body: ReconciliationResolveRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ReconciliationItemView> {
    return this.reconciliation.resolve(params.id, body.note, staffId(principal));
  }

  @Post("run")
  @RequirePermission("crm.payments_inbound.update")
  @HttpCode(200)
  @SelfAudited()
  run(): Promise<ReconciliationRunResult> {
    return this.reconciliation.runNow();
  }
}
