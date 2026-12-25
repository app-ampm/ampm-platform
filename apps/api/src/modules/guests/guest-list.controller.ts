import { Controller, Get, UseGuards } from "@nestjs/common";
import {
  guestCountsQuery,
  guestListQuery,
  type GuestCounts,
  type GuestCountsQuery,
  type GuestListQuery,
  type GuestPage,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { ZodQuery } from "../../common/zod.js";
import { CurrentAccess, CurrentPrincipal, RequirePermission } from "../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import type { Principal } from "../../policy/principal.types.js";
import { GuestLists } from "./guest-list.service.js";
import { GUESTS } from "./guest-reach.js";

/** The guests of every wedding the caller is on (TW-50, D-354), behind the `guests` switch. */
@Controller("guests-admin/guests")
@UseGuards(GuestsFeatureGuard)
export class GuestListController {
  constructor(private readonly guests: GuestLists) {}

  @Get()
  @RequirePermission(`${GUESTS}.read`, { acrossProjects: true })
  list(
    @ZodQuery(guestListQuery) query: GuestListQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestPage> {
    return this.guests.list(principal, access, query);
  }

  /** How many the same filters leave, for the numbers above the list. */
  @Get("counts")
  @RequirePermission(`${GUESTS}.read`, { acrossProjects: true })
  counts(
    @ZodQuery(guestCountsQuery) query: GuestCountsQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestCounts> {
    return this.guests.counts(principal, access, query);
  }
}
