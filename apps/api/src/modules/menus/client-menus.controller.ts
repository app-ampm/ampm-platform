import { Controller, Get, UseGuards } from "@nestjs/common";
import { uuid, type ClientMenuDetail, type ClientMenuList } from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS } from "../../common/rate-limit/route-limits.js";
import { ZodParams } from "../../common/zod.js";
import { CallerChecked, CurrentPrincipal, FAMILY } from "../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import type { Principal } from "../../policy/principal.types.js";
import { ClientMenus } from "./client-menus.service.js";

const projectParam = z.object({ projectId: uuid });
const menuParam = projectParam.extend({ menuId: uuid });

/**
 * The family's menus (CP-34, D-380), behind the `guests` switch as the team's are. Not permission-keyed, like the rest
 * of the portal: the service answers for the caller's own wedding and 404s everyone else. Their yes or no is given to
 * the approval that comes with the menu.
 */
@Controller("projects/weddings/:projectId/menus")
@UseGuards(GuestsFeatureGuard)
@RateLimit(CLIENT_READS)
@CallerChecked(
  "requireOwn finds the wedding among the caller's own, before anything of it is read",
  FAMILY,
)
export class ClientMenusController {
  constructor(private readonly menus: ClientMenus) {}

  @Get()
  list(
    @ZodParams(projectParam) { projectId }: z.infer<typeof projectParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientMenuList> {
    return this.menus.list(principal, projectId);
  }

  @Get(":menuId")
  get(
    @ZodParams(menuParam) at: z.infer<typeof menuParam>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientMenuDetail> {
    return this.menus.get(principal, at);
  }
}
