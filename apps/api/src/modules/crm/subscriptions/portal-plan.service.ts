import { Injectable } from "@nestjs/common";
import { errors, type PortalPaymentList, type PortalPlan } from "@ampm/core";

import { findAccountIdForUser } from "../../../db/account-lookup.js";
import { PrismaService } from "../../../db/prisma.service.js";
import type { Principal } from "../../../policy/principal.types.js";
import { toPortalPlan, toReceiptView } from "./portal-plan.view.js";
import { SubscriptionTermsRepository } from "./subscription-terms.repository.js";

/**
 * The client's own plan and receipts (CP-01, CP-11, D-217). Only a client login reads them, and only
 * for the account it belongs to, looked up from the principal (never the request); anyone else, a demo
 * prospect included, gets the 404 of a record that does not exist.
 */
@Injectable()
export class PortalPlanService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly terms: SubscriptionTermsRepository,
  ) {}

  async plan(principal: Principal): Promise<PortalPlan> {
    const accountId = await this.ownAccount(principal);
    return toPortalPlan(await this.terms.termsOf(accountId), new Date());
  }

  async payments(principal: Principal): Promise<PortalPaymentList> {
    const accountId = await this.ownAccount(principal);
    const rows = await this.terms.receiptsOf(accountId);
    return { items: rows.map(toReceiptView) };
  }

  private async ownAccount(principal: Principal): Promise<string> {
    if (principal.type !== "client") throw errors.notFound();
    const accountId = await findAccountIdForUser(this.prisma, principal.userId);
    if (accountId === null) throw errors.notFound();
    return accountId;
  }
}
