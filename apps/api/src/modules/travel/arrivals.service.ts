import { Injectable } from "@nestjs/common";
import type { ArrivalRoom, ArrivalsDay, ArrivingHome } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { isoDay } from "../../db/stored-times.js";
import { listReach } from "../../policy/list-reach.js";
import type { Principal } from "../../policy/principal.types.js";
import { GUESTS } from "../guests/guest-reach.js";
import { whomToRing } from "../guests/whom-to-ring.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import type { RoomRow } from "../rooms/board/rooming.repository.js";
import { RoomingRepository } from "../rooms/board/rooming.repository.js";
import { ROOMING } from "../rooms/room-keys.js";
import { ArrivalsRepository, type ArrivingRow } from "./arrivals.repository.js";

type RoomsOf = (guestIds: readonly string[]) => ArrivalRoom[];

/**
 * What whoever meets the guests of one day needs beside their journeys (board Team-Arrivals, D-390): whom of each home to
 * ring, and the rooms they sleep in from that day on. Each follows its own right.
 */
@Injectable()
export class Arrivals {
  constructor(
    private readonly records: WeddingRecords,
    private readonly arrivals: ArrivalsRepository,
    private readonly rooms: RoomingRepository,
  ) {}

  async day(
    principal: Principal,
    access: Access,
    projectId: string,
    date: string,
  ): Promise<ArrivalsDay> {
    await this.records.require(principal, access, projectId);
    const rows = await this.arrivals.on(projectId, date);
    const guestIds = rows.flatMap((row) => row.travellers.map(({ guest }) => guest.id));
    const ringsGuests = listReach(principal, `${GUESTS}.read`) !== null;
    const roomsOf =
      listReach(principal, `${ROOMING}.read`) === null
        ? null
        : await this.roomsFrom(projectId, date, guestIds);
    return { date, homes: rows.map((row) => toHome(row, { ringsGuests, roomsOf })) };
  }

  private async roomsFrom(projectId: string, date: string, guestIds: string[]): Promise<RoomsOf> {
    const [rows, hotels] = await Promise.all([
      this.rooms.roomsOf(projectId, guestIds),
      this.records.hotelsOf(projectId),
    ]);
    const theirs = rows.filter(({ checkOutDate }) => isoDay(checkOutDate) > date);
    return (wanted) =>
      theirs
        .filter(({ occupants }) => occupants.some(({ guest }) => wanted.includes(guest.id)))
        .map((row) => toRoom(row, hotels.find(({ id }) => id === row.hotelId)?.name ?? ""))
        .sort((one, other) => byNumber.compare(one.number ?? "", other.number ?? ""));
  }
}

const byNumber = new Intl.Collator("en", { numeric: true });

const toRoom = (row: RoomRow, hotel: string): ArrivalRoom => ({
  hotel,
  kind: row.category.name,
  number: row.roomNumber,
  isConfirmed: row.status !== "requested" && row.status !== "proposed",
});

/** One of those who come, if they have a number; else their household's own contact. */
function ringOf({ travellers, household }: ArrivingRow): ArrivingHome["ring"] {
  const [own, home] = [travellers.map(({ guest }) => guest), household.guests].map(whomToRing);
  const { to, phone } = own?.phone ? own : (home ?? { to: null, phone: null });
  return to !== null && phone !== null ? { name: to, phone } : null;
}

const toHome = (
  row: ArrivingRow,
  { ringsGuests, roomsOf }: { readonly ringsGuests: boolean; readonly roomsOf: RoomsOf | null },
): ArrivingHome => ({
  journeyId: row.id,
  ring: ringsGuests ? ringOf(row) : null,
  rooms: roomsOf && roomsOf(row.travellers.map(({ guest }) => guest.id)),
});
