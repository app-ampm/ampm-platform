import { Injectable } from "@nestjs/common";
import type { RsvpAddedGuest, RsvpGuestReply } from "@ampm/core";

import type { Prisma } from "../../../generated/prisma/client.js";
import { GuestPrivateRepository } from "../guest-private.repository.js";
import { momentsApart } from "../moments-apart.js";
import { answersOf, bothNeeds, type BroughtGuest } from "./rsvp-reply.js";
import type { GuestAtWork } from "./rsvp-sessions.service.js";

type Tx = Prisma.TransactionClient;

const SELF = "self_service" as const;

/** A reply from a link, as it is kept. */
export interface NewWebReply {
  readonly sendId: string;
  readonly noticeVersion: string;
  readonly at: Date;
  readonly payload: Prisma.InputJsonObject;
}

/** The reply a household has sent from its page. */
export interface SentReply {
  readonly sendId: string | null;
}

/** What a household's own reply writes, in the transaction that holds the household. No user wrote any of it. */
@Injectable()
export class RsvpReplyRepository {
  constructor(private readonly needs: GuestPrivateRepository) {}

  /** One at a time for each household, whichever link they came by. */
  async hold({ householdId }: GuestAtWork, tx: Tx): Promise<void> {
    await tx.$queryRaw`SELECT id FROM family_groups WHERE id = ${householdId}::uuid FOR NO KEY UPDATE`;
  }

  /** Whether the session, its link and its household all stand, now that nothing else can change them. */
  async stands({ sessionId }: GuestAtWork, tx: Tx): Promise<boolean> {
    const where = {
      id: sessionId,
      endedAt: null,
      link: { is: { revokedAt: null, deletedAt: null } },
      household: { is: { deletedAt: null } },
    };
    return (await tx.guestSession.count({ where })) > 0;
  }

  /** The reply this household has sent, by the mark its page gave it; null before there is one. */
  sent({ householdId }: GuestAtWork, tx: Tx): Promise<SentReply | null> {
    return tx.rsvpResponse.findFirst({
      where: { familyGroupId: householdId, channel: "web", deletedAt: null },
      select: { sendId: true },
    });
  }

  /** How many people the household is, and how many it may bring. */
  async room(
    { householdId: familyGroupId }: GuestAtWork,
    tx: Tx,
  ): Promise<{ readonly people: number; readonly mayBring: number }> {
    const { maxAdditionalGuests } = await tx.familyGroup.findUniqueOrThrow({
      where: { id: familyGroupId },
      select: { maxAdditionalGuests: true },
    });
    const here = { familyGroupId, deletedAt: null };
    const people = await tx.guest.count({ where: here });
    const brought = await tx.guest.count({ where: { ...here, source: "self_added" } });
    return { people, mayBring: maxAdditionalGuests - brought };
  }

  /** Writes down their yes or no to messages on WhatsApp. A yes they gave before keeps its day. */
  async takesWhatsapp(
    { householdId: id }: GuestAtWork,
    takesIt: boolean,
    at: Date,
    tx: Tx,
  ): Promise<void> {
    await tx.familyGroup.updateMany({
      where: { id, ...(takesIt ? { whatsappOptInAt: null } : {}) },
      data: { whatsappOptInAt: takesIt ? at : null },
    });
  }

  /** Puts whoever the household brings on the list, asked to whatever they answered for. */
  async bring(
    { projectId, householdId: familyGroupId }: GuestAtWork,
    added: readonly RsvpAddedGuest[],
    at: Date,
    tx: Tx,
  ): Promise<BroughtGuest[]> {
    const next = momentsApart();
    const people = added.map((guest) => ({ ...guest, ...next() }));
    if (people.length === 0) return [];
    await tx.guest.createMany({
      data: people.map(({ answers: _answers, ...guest }) => ({
        ...guest,
        projectId,
        familyGroupId,
        source: "self_added" as const,
      })),
    });
    const told = { isInvited: true, respondedAt: at, responseSource: SELF };
    const places = answersOf(people).map((answer) => ({ projectId, ...answer, ...told }));
    await tx.guestFunctionAttendance.createMany({ data: places });
    return people;
  }

  /** What each of the household eats, and what the hospitality team has to know of them. */
  async lookAfter(
    { projectId }: GuestAtWork,
    people: readonly RsvpGuestReply[],
    tx: Tx,
  ): Promise<void> {
    for (const { id, dietaryPreference, allergiesText, accessibilityNeeds } of people) {
      if (dietaryPreference !== null) {
        await tx.guest.update({ where: { id }, data: { dietaryPreference }, select: { id: true } });
      }
      if (allergiesText === null && accessibilityNeeds === null) continue;
      const known = await this.needs.needsOf(projectId, id, tx);
      const both = {
        allergiesText: bothNeeds(known?.allergiesText ?? null, allergiesText),
        accessibilityNeeds: bothNeeds(known?.accessibilityNeeds ?? null, accessibilityNeeds),
      };
      await this.needs.updateGuest(id, both, null, tx);
    }
  }

  /** Keeps the reply as it was sent; its id. */
  async keep(
    { projectId, householdId, link }: GuestAtWork,
    { payload, at, sendId, noticeVersion }: NewWebReply,
    tx: Tx,
  ): Promise<string> {
    const { id } = await tx.rsvpResponse.create({
      data: {
        projectId,
        familyGroupId: householdId,
        channel: "web",
        submittedAt: at,
        rsvpTokenId: link.id,
        sendId,
        noticeVersion,
        payload,
      },
      select: { id: true },
    });
    return id;
  }
}
