import { Injectable } from "@nestjs/common";
import type { HouseholdStay, RsvpKeptRoom, RsvpKnownRooms, RsvpStay } from "@ampm/core";

import type { Prisma } from "../../../generated/prisma/client.js";
import { AuditService } from "../../../policy/audit.service.js";
import { EVERY_ANSWER } from "../../guests/who-comes.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { listedRooms } from "../lists/listed-rooms.js";
import { HouseholdRoomsRepository } from "./household-rooms.repository.js";
import type { HomeAt } from "./household-rooms.service.js";
import { RoomingRepository } from "./rooming.repository.js";
import { toRoomOnBoard } from "./rooming.view.js";
import { SAID_NOTHING, stayAsRecorded } from "./stay-record.js";

type Tx = Prisma.TransactionClient;

/**
 * Where a household sleeps, from its own page (GR-05, D-387): whether it needs a room and what it wishes, and the rooms
 * the hospitality team has confirmed for it. The caller has shown that the page is this household's.
 */
@Injectable()
export class GuestStays {
  constructor(
    private readonly records: WeddingRecords,
    private readonly rooms: RoomingRepository,
    private readonly homes: HouseholdRoomsRepository,
    private readonly audit: AuditService,
  ) {}

  async of(at: HomeAt): Promise<RsvpKnownRooms> {
    const [stay, kept] = await Promise.all([this.said(at), this.kept(at)]);
    return { needsRoom: stay.needsRoom, kept };
  }

  /** What was said of its room so far, by itself or by the team for it. */
  async said({ projectId, householdId }: HomeAt, tx?: Tx): Promise<HouseholdStay> {
    return (await this.homes.stay(projectId, householdId, tx)) ?? SAID_NOTHING;
  }

  /** Keeps what they say. A wish the team wrote down before stands until they write one of their own. */
  async tell(at: HomeAt, { needsRoom, wishes }: RsvpStay, tx: Tx): Promise<void> {
    const { projectId, householdId: entityId } = at;
    const before = await this.said(at, tx);
    const after = { needsRoom, wishes: wishes ?? before.wishes };
    await this.homes.setStay(projectId, entityId, after, null, tx);
    const images = { before: stayAsRecorded(before), after: stayAsRecorded(after) };
    const of = { entityType: "household_stay", entityId, projectId } as const;
    await this.audit.record({ action: "update", ...of, ...images }, tx);
  }

  /** A room may have somebody of another household in it; their name is not for this one. */
  private async kept({ projectId, householdId }: HomeAt): Promise<RsvpKeptRoom[]> {
    const [rows, hotels] = await Promise.all([
      this.rooms.list(projectId, EVERY_ANSWER, householdId),
      this.records.hotelsOf(projectId),
    ]);
    const own = new Map(
      rows
        .flatMap(({ occupants }) => occupants)
        .filter(({ guest }) => guest.household.id === householdId)
        .map(({ guest }) => [guest.id, guest.firstName]),
    );
    const hotelOf = new Map(rows.map(({ id, hotelId }) => [id, hotelId]));
    return listedRooms(rows.map((row) => toRoomOnBoard(row, true))).flatMap((room) => {
      const hotel = hotels.find(({ id }) => id === hotelOf.get(room.id));
      const people = room.people.flatMap(({ guestId }) => own.get(guestId) ?? []);
      const { checkIn, checkOut } = room;
      return hotel && people.length > 0 ? [{ hotel: hotel.name, checkIn, checkOut, people }] : [];
    });
  }
}
