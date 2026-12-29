import { Controller, Delete, Get, HttpCode, Patch, Post } from "@nestjs/common";
import {
  staffSignInResetRequest,
  staffUserCreateRequest,
  staffUserQuery,
  staffUserStatusRequest,
  staffUserUpdateRequest,
  uuid,
  type StaffSignInResetRequest,
  type StaffUserCreateRequest,
  type StaffUserPage,
  type StaffUserQuery,
  type StaffUserStatusRequest,
  type StaffUserUpdateRequest,
  type StaffUserView,
} from "@ampm/core";
import { z } from "zod";

import { ZodBody, ZodParams, ZodQuery } from "../../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../../policy/decorators.js";
import { type Principal, staffId } from "../../../policy/principal.types.js";
import { asSeenBy } from "./as-seen-by.js";
import { StaffAuthenticatorService } from "./staff-authenticator.service.js";
import { StaffUsersService } from "./staff-users.service.js";

const idParam = z.object({ id: uuid });

/**
 * Staff-user administration (Module A, feature 5.1). Reads are open to every staff role
 * (`admin.staff_users.read`), without how and when a colleague signs in (`asSeenBy`); create/update/delete are the Super Admin's. Role assignment is the
 * separate /admin/users surface (slice 6a). Each mutation self-audits in its service transaction.
 */
@Controller("admin")
export class StaffUsersController {
  constructor(
    private readonly users: StaffUsersService,
    private readonly authenticators: StaffAuthenticatorService,
  ) {}

  @Get("staff-users")
  @RequirePermission("admin.staff_users.read")
  async list(
    @ZodQuery(staffUserQuery) query: StaffUserQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<StaffUserPage> {
    const { items, nextCursor } = await this.users.list(query);
    return { items: items.map((user) => asSeenBy(principal, user)), nextCursor };
  }

  @Get("staff-users/:id")
  @RequirePermission("admin.staff_users.read")
  async get(
    @ZodParams(idParam) params: { id: string },
    @CurrentPrincipal() principal: Principal,
  ): Promise<StaffUserView> {
    return asSeenBy(principal, await this.users.get(params.id));
  }

  @Post("staff-users")
  @RequirePermission("admin.staff_users.create")
  @SelfAudited()
  create(
    @ZodBody(staffUserCreateRequest) body: StaffUserCreateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<StaffUserView> {
    return this.users.create(body, staffId(principal));
  }

  @Patch("staff-users/:id")
  @RequirePermission("admin.staff_users.update")
  @SelfAudited()
  update(
    @ZodParams(idParam) params: { id: string },
    @ZodBody(staffUserUpdateRequest) body: StaffUserUpdateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<StaffUserView> {
    return this.users.update(params.id, body, staffId(principal));
  }

  @Patch("staff-users/:id/status")
  @RequirePermission("admin.staff_users.update")
  @SelfAudited()
  setStatus(
    @ZodParams(idParam) params: { id: string },
    @ZodBody(staffUserStatusRequest) body: StaffUserStatusRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<StaffUserView> {
    return this.users.setStatus(params.id, body, staffId(principal));
  }

  @Post("staff-users/:id/reinvite")
  @RequirePermission("admin.staff_users.update")
  @SelfAudited()
  reinvite(@ZodParams(idParam) params: { id: string }): Promise<StaffUserView> {
    return this.users.reinvite(params.id);
  }

  /** Clears the account's authenticator and recovery codes and signs it out (D-142, a lost phone). */
  @Post("staff-users/:id/reset-authenticator")
  @RequirePermission("admin.staff_users.update")
  @HttpCode(200)
  @SelfAudited()
  resetAuthenticator(
    @ZodParams(idParam) params: { id: string },
    @ZodBody(staffSignInResetRequest) { code }: StaffSignInResetRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<StaffUserView> {
    return this.authenticators.reset(params.id, staffId(principal), code);
  }

  @Delete("staff-users/:id")
  @RequirePermission("admin.staff_users.delete")
  @SelfAudited()
  async remove(
    @ZodParams(idParam) params: { id: string },
    @CurrentPrincipal() principal: Principal,
  ): Promise<void> {
    await this.users.remove(params.id, staffId(principal));
  }
}
