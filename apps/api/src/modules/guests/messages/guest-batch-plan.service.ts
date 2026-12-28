import { Injectable } from "@nestjs/common";
import {
  errors,
  GUEST_BATCH_MAX,
  indiaDay,
  isQuietTime,
  nextMessageTime,
  type GuestBatchCheck,
  type GuestBatchRequest,
  type InvitationType,
} from "@ampm/core";

import { isoDay } from "../../../db/stored-times.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import {
  InvitationsRepository,
  type InvitationVersionRow,
} from "../../invitations/invitations.repository.js";
import { GuestLinkMaker } from "../links/guest-link-maker.service.js";
import {
  GuestHomesRepository,
  isAsked,
  isUnanswered,
  type HomeRow,
} from "./guest-homes.repository.js";
import { GuestMessageClock } from "./guest-message-clock.js";
import { GuestMessageRoutes } from "./guest-message-routes.service.js";
import type { Way } from "./guest-message-route.js";
import { carriesLink, needsSide } from "./guest-message-words.js";

type Tx = Prisma.TransactionClient;

const NOT_AGREED =
  "The family has not said yes to this one yet. Only what they said yes to is sent.";
const PER_MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * PER_MINUTE_MS;

/** What a request would do, and all that is written down when it is done. */
export interface BatchPlan {
  readonly version: InvitationVersionRow;
  readonly homes: readonly HomeRow[];
  readonly sendAt: Date;
  readonly check: GuestBatchCheck;
}

/** The wedding a batch is of, held by the transaction. */
export interface PlannedOn {
  readonly projectId: string;
  readonly weddingEnds: Date;
  readonly tx: Tx;
}

/** Works out whom an invitation goes to, how each household is reached, and when (D-372). It writes nothing. */
@Injectable()
export class GuestBatchPlans {
  constructor(
    private readonly invitations: InvitationsRepository,
    private readonly homes: GuestHomesRepository,
    private readonly links: GuestLinkMaker,
    private readonly routes: GuestMessageRoutes,
    private readonly clock: GuestMessageClock,
  ) {}

  async of(request: GuestBatchRequest, on: PlannedOn): Promise<BatchPlan> {
    const { projectId, weddingEnds, tx } = on;
    const { invitation, version } = await this.agreed(projectId, request.invitationId, tx);
    const { invitationType: type, channels } = invitation;
    if (!channels.includes(request.channel)) {
      const message = "This invitation is not meant to go this way";
      throw errors.validation([{ path: "channel", message }]);
    }
    await this.assertSendable(type, on);
    const sendAt = this.timeOf(request.sendAt, weddingEnds);
    const { homes, haveItAlready } = await this.chosen(request, projectId, tx);
    const { channel } = request;
    const routes = await this.routes.of(homes, { type, channel, allowed: channels });
    const going = (way: Way | null) => routes.filter((route) => route.way === way).length;
    const check = {
      homes: homes.length,
      byEmail: going("email"),
      byWhatsapp: going("whatsapp"),
      byHand: going("by_hand"),
      unreachable: going(null),
      haveItAlready,
      askedToNothing: homes.filter((home) => !isAsked(home)).length,
      needSide: homes.filter(({ side }) => needsSide(version, side)).length,
      sendAt: sendAt.toISOString(),
    };
    return { version, homes, sendAt, check };
  }

  /** The version of an invitation the family said yes to; nothing else is ever sent. */
  async agreed(projectId: string, invitationId: string, tx?: Tx) {
    const invitation = await this.invitations.find({ id: invitationId, projectId }, tx);
    if (!invitation) throw errors.notFound();
    const version = invitation.versions.find(({ status }) => status === "approved");
    if (invitation.status !== "approved" || !version) throw errors.conflict(NOT_AGREED);
    return { invitation, version };
  }

  /** Refuses a message once the wedding is over, or one with a link while there is no number a guest can ring. */
  async assertSendable(type: InvitationType, on: PlannedOn): Promise<void> {
    const { projectId, weddingEnds, tx } = on;
    if (carriesLink(type)) await this.links.assertUsable(projectId, weddingEnds, tx);
    else this.links.assertNotOver(weddingEnds);
  }

  /** Now, or at nine when it is too late in the day; a time somebody chose is never moved, but refused. */
  private timeOf(asked: string | null, weddingEnds: Date): Date {
    const now = this.clock.now();
    const at = asked === null ? nextMessageTime(now) : new Date(asked);
    const refuse = (message: string) => errors.validation([{ path: "sendAt", message }]);
    if (at.getTime() < now.getTime() - PER_MINUTE_MS)
      throw refuse("Choose a time that is still to come");
    if (isQuietTime(at)) {
      throw refuse("Guests are left alone from 9 in the evening until 9 in the morning");
    }
    if (indiaDay(at) > isoDay(weddingEnds))
      throw refuse("Choose a time before the wedding is over");
    return at;
  }

  private async chosen(request: GuestBatchRequest, projectId: string, tx: Tx) {
    const { side, language, householdIds: ids } = request;
    const asked = await this.homes.among(projectId, { side, language, ids }, tx);
    const open = request.unansweredOnly ? asked.filter(isUnanswered) : asked;
    const { invitationId, again } = request;
    const having = again
      ? await this.homes.havingOften(invitationId, new Date(Date.now() - DAY_MS), tx)
      : await this.homes.having(invitationId, tx);
    const homes = open.filter(({ id }) => !having.has(id));
    if (homes.length > GUEST_BATCH_MAX) {
      const message = `Send to at most ${GUEST_BATCH_MAX} households at a time`;
      throw errors.validation([{ path: "side", message }]);
    }
    return { homes, haveItAlready: open.length - homes.length };
  }
}
