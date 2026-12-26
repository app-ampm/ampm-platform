import { Controller, Get, HttpCode, Post, Put, UseGuards } from "@nestjs/common";
import {
  finalAccountMoveRequest,
  uuid,
  type DocumentLinkView,
  type FinalAccount,
  type FinalAccountMoveRequest,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../common/request-context.js";
import { ZodBody, ZodParams } from "../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { FINAL_ACCOUNTS } from "./final-account-keys.js";
import { FinalAccounts } from "./final-account.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;

const HERE = { projectParam: "projectId" } as const;

/** What a wedding came to in the end (TW-84, D-426), behind the `wedding_day` switch. */
@Controller("projects-admin/weddings/:projectId/final-account")
@UseGuards(WeddingDayGuard)
export class FinalAccountController {
  constructor(private readonly accounts: FinalAccounts) {}

  @Get()
  @RequirePermission(`${FINAL_ACCOUNTS}.read`, HERE)
  open(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<FinalAccount> {
    return this.accounts.open(principal, access, projectId);
  }

  /** Prepare it, approve it or send it back. §7 says who may do which. */
  @Put("status")
  @RequirePermission(`${FINAL_ACCOUNTS}.update`, HERE)
  @SelfAudited()
  move(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(finalAccountMoveRequest) body: FinalAccountMoveRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<FinalAccount> {
    return this.accounts.move(principal, access, projectId, body);
  }

  /** What the family gets. A POST, because each link is a recorded access of its own. */
  @Post("statement/link")
  @HttpCode(201)
  @RequirePermission(`${FINAL_ACCOUNTS}.read`, HERE)
  @SelfAudited()
  statementLink(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DocumentLinkView> {
    return this.accounts.statementLink(principal, access, projectId);
  }
}
