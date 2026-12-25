import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  giveNumbersRequest,
  uuid,
  type GivenNumbersFile,
  type GiveNumbersRequest,
  type WeddingGivenNumbers,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../../common/request-context.js";
import { ZodBody, ZodParams } from "../../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../../policy/guests-feature.guard.js";
import type { Principal } from "../../../policy/principal.types.js";
import { HEADCOUNTS } from "../menu-keys.js";
import { GivenNumbersService } from "./given-numbers.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;

const HERE = { projectParam: "projectId" } as const;

/**
 * The numbers the hotel was given for a wedding's functions (permission-matrix §5.12 "Headcounts", D-381): the wedding's
 * Project Manager and the Super Admin give them, and whoever reads headcounts reads them and takes the file. Behind the
 * `guests` switch, like the guests they count.
 */
@Controller("projects-admin/weddings/:projectId/given-numbers")
@UseGuards(GuestsFeatureGuard)
export class GivenNumbersController {
  constructor(private readonly numbers: GivenNumbersService) {}

  @Get()
  @RequirePermission(`${HEADCOUNTS}.read`, HERE)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingGivenNumbers> {
    return this.numbers.list(principal, access, projectId);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${HEADCOUNTS}.create`, HERE)
  @SelfAudited()
  give(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(giveNumbersRequest) body: GiveNumbersRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingGivenNumbers> {
    return this.numbers.give(principal, access, projectId, body);
  }

  @Get("file")
  @RequirePermission(`${HEADCOUNTS}.read`, HERE)
  file(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GivenNumbersFile> {
    return this.numbers.file(principal, access, projectId);
  }
}
