import { Controller, Get, Header, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  rsvpAskRequest,
  rsvpCodeRequest,
  rsvpFindRequest,
  rsvpNewLinkRequest,
  rsvpNoCodeRequest,
  rsvpNotUsRequest,
  rsvpOpenRequest,
  rsvpReplyRequest,
  rsvpStartRequest,
  rsvpTravelRequest,
  type Acknowledged,
  type RsvpAskRequest,
  type RsvpCodeRequest,
  type RsvpCodeSent,
  type RsvpFindRequest,
  type RsvpFound,
  type RsvpHeld,
  type RsvpHousehold,
  type RsvpNoCodeRequest,
  type RsvpNotUsRequest,
  type RsvpOpenAnswer,
  type RsvpOpenRequest,
  type RsvpReplyRequest,
  type RsvpTravelRequest,
} from "@ampm/core";

import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { ZodBody } from "../../../common/zod.js";
import { AuditExempt, Public, SelfAudited } from "../../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../../policy/guests-feature.guard.js";
import { RsvpAsks } from "./rsvp-asks.service.js";
import { RsvpHouseholds } from "./rsvp-household.service.js";
import { RsvpReplies } from "./rsvp-replies.service.js";
import {
  RSVP_CODE,
  RSVP_FIND,
  RSVP_LEAVE,
  RSVP_OPEN,
  RSVP_READS,
  RSVP_START,
  RSVP_WRITES,
} from "./rsvp-route-limits.js";
import { ConfirmedGuestGuard, CurrentGuest, RsvpSessionGuard } from "./rsvp-session.guard.js";
import { RsvpSessions, type GuestAtWork } from "./rsvp-sessions.service.js";
import { Rsvp } from "./rsvp.service.js";

const NO_STORE = ["Cache-Control", "no-store"] as const;

/**
 * The guests' own pages (GR-01 to GR-09, D-364, D-365), which the website calls. All are `@Public`: the link's secret,
 * sent in a body only, and then a session (`Authorization: Bearer rvs_…`) are the keys, never a user. While the guest
 * list is switched off every route here is the 404 of one that does not exist, whatever was sent. No route takes the
 * id of a household or a guest: a session is of one household, and that is the one it reads (AC-10.6).
 */
@Controller("rsvp")
@Public()
@UseGuards(GuestsFeatureGuard)
export class RsvpController {
  constructor(
    private readonly rsvp: Rsvp,
    private readonly sessions: RsvpSessions,
    private readonly households: RsvpHouseholds,
    private readonly replies: RsvpReplies,
    private readonly asks: RsvpAsks,
  ) {}

  @Post("open")
  @HttpCode(200)
  @Header(...NO_STORE)
  @RateLimit(RSVP_OPEN)
  @AuditExempt("reads where a link stands and counts the opening on the link itself (D-364)")
  open(@ZodBody(rsvpOpenRequest) { token }: RsvpOpenRequest): Promise<RsvpOpenAnswer> {
    return this.rsvp.open(token);
  }

  @Post("start")
  @HttpCode(200)
  @Header(...NO_STORE)
  @RateLimit(RSVP_START)
  @AuditExempt(
    "opens a session that reads nothing yet; the link's use is recorded at confirm (D-364)",
  )
  start(@ZodBody(rsvpStartRequest) { token }: RsvpOpenRequest): Promise<RsvpFound> {
    return this.rsvp.start(token);
  }

  @Post("find")
  @HttpCode(200)
  @Header(...NO_STORE)
  @RateLimit(RSVP_FIND)
  @SelfAudited()
  find(@ZodBody(rsvpFindRequest) body: RsvpFindRequest): Promise<RsvpCodeSent> {
    return this.rsvp.find(body);
  }

  @Post("code")
  @HttpCode(200)
  @Header(...NO_STORE)
  @RateLimit(RSVP_CODE)
  @AuditExempt(
    "opens a session that reads nothing yet; the link's use is recorded at confirm (D-364)",
  )
  code(@ZodBody(rsvpCodeRequest) body: RsvpCodeRequest): Promise<RsvpFound> {
    return this.rsvp.enter(body);
  }

  @Post("no-code")
  @HttpCode(200)
  @Header(...NO_STORE)
  @RateLimit(RSVP_CODE)
  @SelfAudited()
  noCode(@ZodBody(rsvpNoCodeRequest) body: RsvpNoCodeRequest): Promise<RsvpHeld> {
    return this.rsvp.noCode(body);
  }

  @Post("new-link")
  @HttpCode(200)
  @Header(...NO_STORE)
  @RateLimit(RSVP_FIND)
  @SelfAudited()
  newLink(@ZodBody(rsvpNewLinkRequest) body: RsvpFindRequest): Promise<RsvpHeld> {
    return this.rsvp.newLink(body);
  }

  @Post("confirm")
  @HttpCode(200)
  @RateLimit(RSVP_WRITES)
  @UseGuards(RsvpSessionGuard)
  @SelfAudited()
  confirm(@CurrentGuest() guest: GuestAtWork): Promise<Acknowledged> {
    return this.sessions.confirm(guest);
  }

  @Post("not-us")
  @HttpCode(200)
  @RateLimit(RSVP_FIND)
  @UseGuards(RsvpSessionGuard)
  @SelfAudited()
  notUs(
    @ZodBody(rsvpNotUsRequest) body: RsvpNotUsRequest,
    @CurrentGuest() guest: GuestAtWork,
  ): Promise<RsvpHeld> {
    return this.rsvp.notUs(guest, body);
  }

  @Get("household")
  @Header(...NO_STORE)
  @RateLimit(RSVP_READS)
  @UseGuards(ConfirmedGuestGuard)
  household(@CurrentGuest() guest: GuestAtWork): Promise<RsvpHousehold> {
    return this.households.read(guest);
  }

  @Post("reply")
  @HttpCode(200)
  @Header(...NO_STORE)
  @RateLimit(RSVP_WRITES)
  @UseGuards(ConfirmedGuestGuard)
  @SelfAudited()
  reply(
    @ZodBody(rsvpReplyRequest) body: RsvpReplyRequest,
    @CurrentGuest() guest: GuestAtWork,
  ): Promise<RsvpHousehold> {
    return this.replies.send(guest, body);
  }

  @Post("travel")
  @HttpCode(200)
  @Header(...NO_STORE)
  @RateLimit(RSVP_WRITES)
  @UseGuards(ConfirmedGuestGuard)
  @SelfAudited()
  travel(
    @ZodBody(rsvpTravelRequest) body: RsvpTravelRequest,
    @CurrentGuest() guest: GuestAtWork,
  ): Promise<RsvpHousehold> {
    return this.replies.tellWay(guest, body);
  }

  @Post("ask")
  @HttpCode(200)
  @RateLimit(RSVP_WRITES)
  @UseGuards(ConfirmedGuestGuard)
  @SelfAudited()
  ask(
    @ZodBody(rsvpAskRequest) body: RsvpAskRequest,
    @CurrentGuest() guest: GuestAtWork,
  ): Promise<Acknowledged> {
    return this.asks.ask(guest, body);
  }

  @Post("leave")
  @HttpCode(200)
  @RateLimit(RSVP_LEAVE)
  @UseGuards(RsvpSessionGuard)
  @AuditExempt("ends the guest's own session, which holds its end itself (D-364)")
  async leave(@CurrentGuest() guest: GuestAtWork): Promise<Acknowledged> {
    await this.sessions.end(guest);
    return { ok: true };
  }
}
