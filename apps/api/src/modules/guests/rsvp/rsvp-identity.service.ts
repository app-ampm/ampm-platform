import { Injectable } from "@nestjs/common";
import {
  isRsvpNoticeNow,
  rsvpReplyError,
  type IdentityDocumentStarted,
  type RsvpHousehold,
  type RsvpIdentityRequest,
  type RsvpKnownIdentity,
} from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { GuestIdentity } from "../../identity-documents/guest-identity.service.js";
import { STANDING } from "../guest-reach.js";
import type { GuestAtWork } from "./rsvp-sessions.service.js";
import { RsvpStanding } from "./rsvp-standing.service.js";

type Tx = Prisma.TransactionClient;
type Person = RsvpHousehold["guests"][number];

/** Who is asked for one: the grown-ups who come to anything. A child's, where a hotel wants it, goes through the team. */
const isAskedOf = ({ ageBand, answers }: Pick<Person, "ageBand" | "answers">): boolean =>
  ageBand === "adult" && answers.some(({ isComing }) => isComing === true);

/**
 * Sending an identity document from a guest's own page (AC-10.9, D-393): only where the wedding asks, once the reply is
 * in, for a grown-up of this household who comes, and once for each.
 */
@Injectable()
export class RsvpIdentity {
  constructor(
    private readonly prisma: PrismaService,
    private readonly standing: RsvpStanding,
    private readonly documents: GuestIdentity,
  ) {}

  /** What the page shows of it: who is asked, and whose came. */
  async read(
    guest: GuestAtWork,
    people: readonly Person[],
    isSent: boolean,
  ): Promise<RsvpKnownIdentity[] | null> {
    if (!isSent || !asks(guest)) return null;
    const asked = people.filter(isAskedOf).map(({ id }) => id);
    const received = await this.documents.receivedOf(guest.projectId, asked);
    return asked.map((guestId) => ({ guestId, isReceived: received.has(guestId) }));
  }

  /** What it is; its picture follows (`receive`). */
  async start(guest: GuestAtWork, request: RsvpIdentityRequest): Promise<IdentityDocumentStarted> {
    const id = await this.prisma.$transaction(async (tx) => {
      await this.requireOpen(guest, tx);
      if (!isRsvpNoticeNow(request.noticeVersion)) throw rsvpReplyError("notice");
      if (!(await this.isAsked(guest, request.guestId, tx))) throw rsvpReplyError("changed");
      return this.documents.expect(guest.projectId, request, tx);
    });
    return { id };
  }

  receive(guest: GuestAtWork, documentId: string, readFile: () => Promise<Buffer>): Promise<void> {
    if (!asks(guest)) throw rsvpReplyError("changed");
    return this.documents.receive(guest, documentId, readFile, (tx) => this.requireOpen(guest, tx));
  }

  private async requireOpen(guest: GuestAtWork, tx: Tx): Promise<void> {
    const sent = await this.standing.hold(guest, tx);
    if (sent === null || !asks(guest)) throw rsvpReplyError("changed");
  }

  private async isAsked(guest: GuestAtWork, guestId: string, tx: Tx): Promise<boolean> {
    const comes = { deletedAt: null, isInvited: true, status: "attending" as const };
    const where = {
      id: guestId,
      projectId: guest.projectId,
      familyGroupId: guest.householdId,
      ageBand: "adult" as const,
      deletedAt: null,
      attendance: { some: { ...comes, weddingFunction: STANDING } },
    };
    return (await tx.guest.count({ where })) === 1;
  }
}

/** Whether the wedding needs them, as its settings said when this request came in. */
const asks = ({ link }: GuestAtWork): boolean => link.project.guestSettings?.asksIdentity ?? false;
