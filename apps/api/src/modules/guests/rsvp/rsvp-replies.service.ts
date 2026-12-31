import { Injectable } from "@nestjs/common";
import {
  errors,
  HOUSEHOLD_GUESTS_MAX,
  indiaDay,
  isRsvpNoticeNow,
  RSVP_ERRORS,
  rsvpReplyError,
  type RsvpHousehold,
  type RsvpReplyRequest,
  type RsvpTravelRequest,
} from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { isoDay } from "../../../db/stored-times.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { GuestAudit } from "../guest-audit.service.js";
import { GuestHelpNotices } from "../help/guest-help-notices.js";
import { HouseholdRepliesRepository } from "../household-replies.repository.js";
import { RsvpHouseholds } from "./rsvp-household.service.js";
import { answeredPlaces, answersOf, comersOf, isWhole, keptWebReply } from "./rsvp-reply.js";
import { RsvpReplyRepository } from "./rsvp-reply.repository.js";
import type { GuestAtWork } from "./rsvp-sessions.service.js";
import { RsvpStanding } from "./rsvp-standing.service.js";
import { RsvpWay } from "./rsvp-way.service.js";

type Tx = Prisma.TransactionClient;

/**
 * The reply a household sends from its own page (GR-06, AC-10.1, D-365): once, whole, and in one transaction that holds
 * the household still, so of two sent at the same moment the first stands and the other is told so (AC-10.8). The same one
 * sent twice, by a double press or over a bad line, is told that it stands (AC-26.1). The answers are the rows the team
 * writes too, so nothing is ever there twice.
 */
@Injectable()
export class RsvpReplies {
  constructor(
    private readonly prisma: PrismaService,
    private readonly standing: RsvpStanding,
    private readonly households: RsvpHouseholds,
    private readonly answers: HouseholdRepliesRepository,
    private readonly replies: RsvpReplyRepository,
    private readonly audit: GuestAudit,
    private readonly notices: GuestHelpNotices,
    private readonly way: RsvpWay,
  ) {}

  async send(guest: GuestAtWork, request: RsvpReplyRequest): Promise<RsvpHousehold> {
    const isNew = await this.prisma.$transaction(async (tx) => {
      const sent = await this.standing.hold(guest, tx);
      if (sent?.sendId === request.sendId) return false;
      if (sent !== null) throw rsvpReplyError("replied");
      if (!isRsvpNoticeNow(request.noticeVersion)) throw rsvpReplyError("notice");
      await this.write(guest, request, tx);
      return true;
    });
    const replyBy = guest.link.project.guestSettings?.replyBy;
    if (isNew && replyBy && isoDay(replyBy) < indiaDay(new Date())) {
      await this.notices.repliedLate(guest.projectId);
    }
    return this.households.read(guest);
  }

  /** How they travel and whether they need a room, said after the reply (GR-05, D-387). */
  async tellWay(guest: GuestAtWork, travel: RsvpTravelRequest): Promise<RsvpHousehold> {
    await this.prisma.$transaction(async (tx) => {
      if ((await this.standing.hold(guest, tx)) === null) throw rsvpReplyError("changed");
      const places = await this.answers.places(guest.projectId, guest.householdId, tx);
      await this.way.write(guest, travel, comersOf(places), tx);
    });
    return this.households.read(guest);
  }

  private async write(guest: GuestAtWork, request: RsvpReplyRequest, tx: Tx): Promise<void> {
    const { projectId, householdId } = guest;
    const { guests, added, sendId, noticeVersion, takesWhatsapp, travel } = request;
    const places = await this.answers.places(projectId, householdId, tx);
    if (!isWhole(request, places)) throw rsvpReplyError("changed");
    await this.assertRoom(guest, added.length, tx);
    const at = new Date();
    const answered = answeredPlaces(places, answersOf(guests));
    await this.answers.answer(answered, { actorId: null, source: "self_service" }, at, tx);
    await this.replies.lookAfter(guest, guests, tx);
    const brought = await this.replies.bring(guest, added, at, tx);
    if (takesWhatsapp !== null) await this.replies.takesWhatsapp(guest, takesWhatsapp, at, tx);
    const people = [...guests, ...brought];
    if (travel) await this.way.write(guest, travel, comersOf(answersOf(people)), tx);
    const payload = keptWebReply(people, brought);
    const replyId = await this.replies.keep(guest, { sendId, noticeVersion, at, payload }, tx);
    const after = {
      replyId,
      guestIds: people.map(({ id }) => id),
      addedIds: payload.added,
      needsIds: payload.needs,
      ...(takesWhatsapp === null ? {} : { takesWhatsapp }),
    };
    const of = { entityType: "family_group", entityId: householdId, projectId } as const;
    await this.audit.record({ action: "update", ...of, after }, tx);
  }

  /** Refuses more people than AMPM lets the household bring, whatever its page shows (AC-10.4). */
  private async assertRoom(guest: GuestAtWork, more: number, tx: Tx): Promise<void> {
    if (more === 0) return;
    const { people, mayBring } = await this.replies.room(guest, tx);
    if (more > mayBring || people + more > HOUSEHOLD_GUESTS_MAX)
      throw errors.forbidden(RSVP_ERRORS.noRoom);
  }
}
