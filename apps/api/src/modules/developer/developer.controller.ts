import { Controller, Get, Header, HttpCode, Post, Put } from "@nestjs/common";
import {
  removeProviderKeys,
  saveProviderKeys,
  startUpdateJob,
  type Failures,
  type PhoneApps,
  type ProviderKeys,
  type RemoveProviderKeys,
  type SaveProviderKeys,
  type StartUpdateJob,
  type UpdatesBoard,
} from "@ampm/core";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { DEVELOPER, DEVELOPER_CHANGE } from "../../common/rate-limit/route-limits.js";
import { ZodBody } from "../../common/zod.js";
import {
  AuditExempt,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { FailuresService } from "./failures.service.js";
import { PhoneAppsService } from "./phone-apps.service.js";
import { ProviderKeysService } from "./provider-keys.service.js";
import { UpdatesService } from "./updates.service.js";

const READ = "admin.developer.read";
const CHANGE = "admin.developer.update";

/** The Developer page (permission-matrix §5.1 and its note 53): the Super Admin's alone, whatever a custom role holds. */
@Controller("admin/developer")
export class DeveloperController {
  constructor(
    private readonly updates: UpdatesService,
    private readonly phones: PhoneAppsService,
    private readonly keys: ProviderKeysService,
    private readonly failures: FailuresService,
  ) {}

  @Get("updates")
  @RequirePermission(READ)
  @RateLimit(DEVELOPER)
  @Header("Cache-Control", "no-store")
  board(@CurrentPrincipal() principal: Principal): Promise<UpdatesBoard> {
    return this.updates.board(principal);
  }

  @Get("updates/apps")
  @RequirePermission(READ)
  @RateLimit(DEVELOPER)
  @Header("Cache-Control", "no-store")
  apps(@CurrentPrincipal() principal: Principal): Promise<PhoneApps> {
    return this.phones.read(principal);
  }

  /** Changes nothing: it has the server look again. */
  @Post("updates/look")
  @RequirePermission(READ)
  @RateLimit(DEVELOPER)
  @HttpCode(200)
  @AuditExempt("asks the server's helper to look again at what is live; no business record changes")
  look(@CurrentPrincipal() principal: Principal): Promise<UpdatesBoard> {
    return this.updates.look(principal);
  }

  @Post("updates/jobs")
  @RequirePermission(CHANGE)
  @RateLimit(DEVELOPER_CHANGE)
  @HttpCode(200)
  @SelfAudited()
  start(
    @ZodBody(startUpdateJob) body: StartUpdateJob,
    @CurrentPrincipal() principal: Principal,
  ): Promise<UpdatesBoard> {
    return this.updates.start(body, principal);
  }

  @Get("failures")
  @RequirePermission(READ)
  @RateLimit(DEVELOPER)
  @Header("Cache-Control", "no-store")
  failed(@CurrentPrincipal() principal: Principal): Promise<Failures> {
    return this.failures.read(principal);
  }

  @Get("keys")
  @RequirePermission(READ)
  @RateLimit(DEVELOPER)
  @Header("Cache-Control", "no-store")
  list(@CurrentPrincipal() principal: Principal): Promise<ProviderKeys> {
    return this.keys.list(principal);
  }

  @Put("keys")
  @RequirePermission(CHANGE)
  @RateLimit(DEVELOPER_CHANGE)
  @Header("Cache-Control", "no-store")
  @SelfAudited()
  save(
    @ZodBody(saveProviderKeys) body: SaveProviderKeys,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ProviderKeys> {
    return this.keys.save(body, principal);
  }

  @Post("keys/remove")
  @RequirePermission(CHANGE)
  @RateLimit(DEVELOPER_CHANGE)
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @SelfAudited()
  remove(
    @ZodBody(removeProviderKeys) body: RemoveProviderKeys,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ProviderKeys> {
    return this.keys.remove(body, principal);
  }
}
