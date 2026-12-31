import { Controller, Delete, Get, Put } from "@nestjs/common";
import {
  setTopicPreference,
  whatsappOptInRequest,
  type NotificationPreferences,
  type SetTopicPreference,
  type WhatsappOptInRequest,
} from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS, CLIENT_WRITES } from "../../../common/rate-limit/route-limits.js";
import { ZodBody, ZodParams } from "../../../common/zod.js";
import {
  AuditExempt,
  CallerChecked,
  CurrentPrincipal,
  SelfAudited,
} from "../../../policy/decorators.js";
import type { Principal } from "../../../policy/principal.types.js";
import { NotificationPreferencesService } from "./notification-preferences.service.js";

const topicParam = z.object({ topic: z.string().regex(/^[a-z_]{1,64}$/) });
type TopicParam = z.infer<typeof topicParam>;

/** A person's choice of how they hear about something changes nothing anyone else sees or relies on. */
const OWN_CHOICE =
  "the caller's own choice of channel for a topic; the preference row is the record, not a §9 action";

/**
 * `/me/notification-preferences` and `/me/whatsapp-opt-in`: the signed-in person's own preferences, for
 * staff, clients and demo prospects (W2 slice 2c, D-211). Authenticated but not @RequirePermission: the
 * service decides per principal type and every refusal is a 404. The WhatsApp opt-in is consent, so the
 * service audits it.
 */
@Controller("me")
@RateLimit(CLIENT_READS)
@CallerChecked(
  "everybody signed in, about their own choices: the service works on the caller's id alone",
)
export class NotificationPreferencesController {
  constructor(private readonly preferences: NotificationPreferencesService) {}

  @Get("notification-preferences")
  get(@CurrentPrincipal() principal: Principal): Promise<NotificationPreferences> {
    return this.preferences.get(principal);
  }

  @Put("notification-preferences/:topic")
  @RateLimit(CLIENT_WRITES)
  @AuditExempt(OWN_CHOICE)
  setTopic(
    @ZodParams(topicParam) params: TopicParam,
    @ZodBody(setTopicPreference) body: SetTopicPreference,
    @CurrentPrincipal() principal: Principal,
  ): Promise<NotificationPreferences> {
    return this.preferences.setTopic(principal, params.topic, body);
  }

  @Put("whatsapp-opt-in")
  @RateLimit(CLIENT_WRITES)
  @SelfAudited()
  optIn(
    @ZodBody(whatsappOptInRequest) body: WhatsappOptInRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<NotificationPreferences> {
    return this.preferences.optIn(principal, body);
  }

  @Delete("whatsapp-opt-in")
  @RateLimit(CLIENT_WRITES)
  @SelfAudited()
  optOut(@CurrentPrincipal() principal: Principal): Promise<NotificationPreferences> {
    return this.preferences.optOut(principal);
  }
}
