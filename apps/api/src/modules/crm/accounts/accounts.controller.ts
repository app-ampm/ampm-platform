import { Controller, Get, HttpCode, Patch, Post } from "@nestjs/common";
import {
  accountListQuery,
  accountSuspendRequest,
  accountUpdateRequest,
  leadConvertRequest,
  uuid,
  type AccountDetailView,
  type AccountListQuery,
  type AccountPage,
  type AccountStandingView,
  type AccountSuspendRequest,
  type AccountUpdateRequest,
  type LeadConvertRequest,
  type LeadConvertResponse,
} from "@ampm/core";
import { SUSPEND_CLIENT_ACCOUNT_GUARD } from "@ampm/policy";
import { z } from "zod";

import { ZodBody, ZodParams, ZodQuery } from "../../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../../policy/decorators.js";
import { type Principal, staffId } from "../../../policy/principal.types.js";
import { AccountSuspensionService } from "./account-suspension.service.js";
import { AccountsService } from "./accounts.service.js";

/**
 * Client accounts (Module B CRM, feature 8.2). Convert creates an account from a lead and is a
 * system-set lead transition, so it is guarded by `crm.accounts.create` (SA/SM) and writes its own
 * precise audit (`@SelfAudited`). The reads and the details edit are the client hub (TW-13): edit is
 * `crm.accounts.update` (SA/SM); the contacts are AccountContactsController. Suspending an account and
 * lifting it (D-215), and reading where it stands, pass the billing-field update guard (SA, SM, FA) and
 * are decided in the service: the Super Admin and Finance.
 */
@Controller("crm")
export class AccountsController {
  constructor(
    private readonly accounts: AccountsService,
    private readonly suspension: AccountSuspensionService,
  ) {}

  @Post("leads/:leadId/convert")
  @RequirePermission("crm.accounts.create")
  @SelfAudited()
  @HttpCode(201)
  convert(
    @ZodParams(z.object({ leadId: uuid })) params: { leadId: string },
    @ZodBody(leadConvertRequest) body: LeadConvertRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<LeadConvertResponse> {
    return this.accounts.convert(params.leadId, body, staffId(principal));
  }

  @Get("accounts")
  @RequirePermission("crm.accounts.read")
  list(@ZodQuery(accountListQuery) query: AccountListQuery): Promise<AccountPage> {
    return this.accounts.list(query);
  }

  @Get("accounts/:accountId")
  @RequirePermission("crm.accounts.read")
  get(
    @ZodParams(z.object({ accountId: uuid })) params: { accountId: string },
  ): Promise<AccountDetailView> {
    return this.accounts.get(params.accountId);
  }

  @Patch("accounts/:accountId")
  @RequirePermission("crm.accounts.update")
  @SelfAudited()
  update(
    @ZodParams(z.object({ accountId: uuid })) params: { accountId: string },
    @ZodBody(accountUpdateRequest) body: AccountUpdateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<AccountDetailView> {
    return this.accounts.update(params.accountId, body, staffId(principal));
  }

  /** Where the account stands, for those who may pause it: Finance may not read the account (D-267). */
  @Get("accounts/:accountId/standing")
  @RequirePermission(SUSPEND_CLIENT_ACCOUNT_GUARD.key, {
    fields: SUSPEND_CLIENT_ACCOUNT_GUARD.fields,
  })
  standing(
    @ZodParams(z.object({ accountId: uuid })) params: { accountId: string },
    @CurrentPrincipal() principal: Principal,
  ): Promise<AccountStandingView> {
    return this.suspension.standing(params.accountId, principal);
  }

  @Post("accounts/:accountId/suspend")
  @RequirePermission(SUSPEND_CLIENT_ACCOUNT_GUARD.key, {
    fields: SUSPEND_CLIENT_ACCOUNT_GUARD.fields,
  })
  @SelfAudited()
  @HttpCode(200)
  suspend(
    @ZodParams(z.object({ accountId: uuid })) params: { accountId: string },
    @ZodBody(accountSuspendRequest) body: AccountSuspendRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<AccountStandingView> {
    return this.suspension.suspend(params.accountId, body.reason, principal);
  }

  @Post("accounts/:accountId/reinstate")
  @RequirePermission(SUSPEND_CLIENT_ACCOUNT_GUARD.key, {
    fields: SUSPEND_CLIENT_ACCOUNT_GUARD.fields,
  })
  @SelfAudited()
  @HttpCode(200)
  reinstate(
    @ZodParams(z.object({ accountId: uuid })) params: { accountId: string },
    @CurrentPrincipal() principal: Principal,
  ): Promise<AccountStandingView> {
    return this.suspension.reinstate(params.accountId, principal);
  }
}
