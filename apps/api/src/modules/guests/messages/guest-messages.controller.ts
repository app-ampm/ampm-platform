import { Controller, Get, Header, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  guestHandOutcome,
  guestMessagesQuery,
  uuid,
  type GuestHandMessage,
  type GuestHandOutcome,
  type GuestMessage,
  type GuestMessagePage,
  type GuestMessagesQuery,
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
import { MESSAGES } from "../guest-reach.js";
import { GuestHandMessages } from "./guest-hand-messages.service.js";

const projectParam = z.object({ projectId: uuid });
const messageParam = projectParam.extend({ messageId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
type MessageParam = z.infer<typeof messageParam>;

const PROJECT = { projectParam: "projectId" } as const;

/** What each household was sent (TW-54), and what the team sends by hand, behind the `guests` switch. */
@Controller("projects-admin/weddings/:projectId/guest-messages")
@UseGuards(GuestsFeatureGuard)
export class GuestMessagesController {
  constructor(private readonly messages: GuestHandMessages) {}

  @Get()
  @RequirePermission(`${MESSAGES}.read`, PROJECT)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodQuery(guestMessagesQuery) query: GuestMessagesQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestMessagePage> {
    return this.messages.list(principal, access, projectId, query);
  }

  /** The household's own link is in the words, so nobody who may only read messages is given them. */
  @Get(":messageId/by-hand")
  @Header("Cache-Control", "no-store")
  @RequirePermission(`${MESSAGES}.update`, PROJECT)
  words(
    @ZodParams(messageParam) ref: MessageParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestHandMessage> {
    return this.messages.words(principal, access, ref);
  }

  @Post(":messageId/by-hand")
  @HttpCode(200)
  @RequirePermission(`${MESSAGES}.update`, PROJECT)
  @SelfAudited()
  settle(
    @ZodParams(messageParam) ref: MessageParam,
    @ZodBody(guestHandOutcome) body: GuestHandOutcome,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestMessage> {
    return this.messages.settle(principal, access, ref, body);
  }
}
