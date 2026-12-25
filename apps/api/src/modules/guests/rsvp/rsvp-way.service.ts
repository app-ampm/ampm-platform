import { Injectable } from "@nestjs/common";
import {
  errors,
  isTravelDay,
  RSVP_TRAVEL_ERRORS,
  rsvpReplyError,
  type RsvpHousehold,
  type RsvpJourney,
  type RsvpKnownJourney,
  type RsvpStay,
  type RsvpTravel,
  type TravelDirection,
} from "@ampm/core";

import type { Prisma } from "../../../generated/prisma/client.js";
import { GuestStays } from "../../rooms/board/guest-stays.service.js";
import { GuestJourneys } from "../../travel/guest-journeys.service.js";
import { rsvpWeddingOf } from "./rsvp-link-state.js";
import type { GuestAtWork } from "./rsvp-sessions.service.js";

type Tx = Prisma.TransactionClient;

/** Whether they say what AMPM has already: the same send again, over a bad line, writes nothing twice (AC-26.1). */
const isKnown = (sent: RsvpJourney, known: readonly RsvpKnownJourney[]): boolean =>
  known.some(
    ({ mode, number, date, time, needsPickup }) =>
      mode === sent.mode &&
      number === sent.number &&
      date === sent.date &&
      time === sent.time &&
      needsPickup === sent.needsPickup,
  );

/**
 * How a household comes, goes home and sleeps, by its own word (GR-05, D-387): only what the wedding asks for, and each
 * once. What was said already, there or to the team, is the team's to change (AC-10.13).
 */
@Injectable()
export class RsvpWay {
  constructor(
    private readonly journeys: GuestJourneys,
    private readonly stays: GuestStays,
  ) {}

  /** What its page shows of it; null where the wedding does not ask. */
  async read(guest: GuestAtWork): Promise<Pick<RsvpHousehold, "travel" | "rooms">> {
    const { asksTravel, asksRooms } = rsvpWeddingOf(guest.link);
    const [travel, rooms] = await Promise.all([
      asksTravel ? this.journeys.of(guest) : null,
      asksRooms ? this.stays.of(guest) : null,
    ]);
    return { travel, rooms };
  }

  /** Writes what they say of it for those who come. */
  async write(
    guest: GuestAtWork,
    { arrival, departure, stay }: RsvpTravel,
    comers: readonly string[],
    tx: Tx,
  ): Promise<void> {
    if (!arrival && !departure && !stay) return;
    const { asksTravel, asksRooms } = rsvpWeddingOf(guest.link);
    const isAsked = (asksTravel || !(arrival ?? departure)) && (asksRooms || !stay);
    if (!isAsked || comers.length === 0) throw rsvpReplyError("changed");
    await this.travel(guest, "arrival", { sent: arrival, comers }, tx);
    await this.travel(guest, "departure", { sent: departure, comers }, tx);
    if (stay) await this.stay(guest, stay, tx);
  }

  private async travel(
    guest: GuestAtWork,
    direction: TravelDirection,
    { sent, comers }: { readonly sent: RsvpJourney | null; readonly comers: readonly string[] },
    tx: Tx,
  ): Promise<void> {
    if (!sent) return;
    const path = `travel.${direction}.date`;
    if (!isTravelDay(sent.date, direction, rsvpWeddingOf(guest.link)))
      throw errors.validation([{ path, message: RSVP_TRAVEL_ERRORS.day }], RSVP_TRAVEL_ERRORS.day);
    const known = (await this.journeys.of(guest, tx))[direction];
    if (isKnown(sent, known)) return;
    if (known.length > 0) throw rsvpReplyError("changed");
    await this.journeys.tell(guest, direction, { journey: sent, guestIds: comers }, tx);
  }

  /** Only what nobody has said yet, by them or by the team for them; the same again stands. */
  private async stay(guest: GuestAtWork, stay: RsvpStay, tx: Tx): Promise<void> {
    const { needsRoom, wishes } = await this.stays.said(guest, tx);
    if (needsRoom === "unknown") return this.stays.tell(guest, stay, tx);
    const isSame = needsRoom === stay.needsRoom && (stay.wishes ?? wishes) === wishes;
    if (!isSame) throw rsvpReplyError("changed");
  }
}
