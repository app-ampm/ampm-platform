import { Controller, Get, Header, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  guestLinkCreateRequest,
  guestLinksQuery,
  guestLinkUpdateRequest,
  uuid,
  type GuestLink,
  type GuestLinkCreateRequest,
  type GuestLinkPage,
  type GuestLinksQuery,
  type GuestLinkUpdateRequest,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../../common/request-context.js";
import { ZodBody, ZodParams, ZodQuery } from "../../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../../policy/guests-feature.guard.js";
import type { Principal } from "../../../policy/principal.types.js";
import { LINKS } from "../guest-reach.js";
import { GuestLinks } from "./guest-links.service.js";

const projectParam = z.object({ projectId: uuid });
const linkParam = projectParam.extend({ linkId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
type LinkParam = z.infer<typeof linkParam>;

const PROJECT = { projectParam: "projectId" } as const;
/** An answer with a link's address in it is kept by nobody on the way. */
const NO_STORE = ["Cache-Control", "no-store"] as const;

/** The links a wedding's guests answer from (TW-54, permission-matrix §5.10, D-364), behind the `guests` switch. */
@Controller("projects-admin/weddings/:projectId/guest-links")
@UseGuards(GuestsFeatureGuard)
export class GuestLinksController {
  constructor(private readonly links: GuestLinks) {}

  @Get()
  @Header(...NO_STORE)
  @RequirePermission(`${LINKS}.read`, PROJECT)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodQuery(guestLinksQuery) query: GuestLinksQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestLinkPage> {
    return this.links.list(principal, access, projectId, query);
  }

  @Post()
  @HttpCode(201)
  @Header(...NO_STORE)
  @RequirePermission(`${LINKS}.create`, PROJECT)
  @SelfAudited()
  create(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(guestLinkCreateRequest) body: GuestLinkCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestLink> {
    return this.links.create(principal, access, projectId, body);
  }

  @Patch(":linkId")
  @Header(...NO_STORE)
  @RequirePermission(`${LINKS}.update`, PROJECT)
  @SelfAudited()
  update(
    @ZodParams(linkParam) ref: LinkParam,
    @ZodBody(guestLinkUpdateRequest) body: GuestLinkUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestLink> {
    return this.links.update(principal, access, ref, body);
  }

  @Post(":linkId/stop")
  @HttpCode(200)
  @Header(...NO_STORE)
  @RequirePermission(`${LINKS}.update`, PROJECT)
  @SelfAudited()
  stop(
    @ZodParams(linkParam) ref: LinkParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestLink> {
    return this.links.stop(principal, access, ref);
  }

  /** Issues a link, so it needs the right to make one. */
  @Post(":linkId/replace")
  @HttpCode(201)
  @Header(...NO_STORE)
  @RequirePermission(`${LINKS}.create`, PROJECT)
  @SelfAudited()
  replace(
    @ZodParams(linkParam) ref: LinkParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestLink> {
    return this.links.replace(principal, access, ref);
  }
}
