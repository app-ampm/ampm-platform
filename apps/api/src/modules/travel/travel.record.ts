import { Injectable } from "@nestjs/common";
import { formatDay, indiaDay, journeyWithCity } from "@ampm/core";

import {
  type GuestErasure,
  GuestRecord,
  type Held,
  type HeldFact,
  type HeldGuest,
} from "../../common/guest-record.js";
import { PrismaService } from "../../db/prisma.service.js";
import { clockTime, isoDay } from "../../db/stored-times.js";
import type { GuestDeparture, Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

const JOURNEY = {
  direction: true,
  mode: true,
  number: true,
  fromPlace: true,
  toPlace: true,
  travelDate: true,
  travelTime: true,
  arrivedAt: true,
  notes: true,
  status: true,
} as const satisfies Prisma.TravelSegmentSelect;

const RIDE = {
  direction: true,
  transferDate: true,
  transferTime: true,
} as const satisfies Prisma.TransferSelect;

type Journey = Prisma.TravelSegmentGetPayload<{ select: typeof JOURNEY }>;
type Ride = Prisma.TransferGetPayload<{ select: typeof RIDE }>;

const at = (day: Date, time: Date | null): string =>
  [formatDay(isoDay(day)), time && clockTime(time)].filter(Boolean).join(", ");

function journeyLine(journey: Journey): HeldFact {
  const { direction, mode, number, fromPlace: from, toPlace: to, notes } = journey;
  const way = direction === "arrival" ? "How you come" : "How you go home";
  const more = [
    ...(journey.status === "cancelled" ? ["Called off"] : []),
    ...(journey.arrivedAt === null ? [] : ["Our team saw you arrive"]),
    ...(notes === null ? [] : [notes]),
  ];
  const what = journeyWithCity({ direction, mode, number, from, to });
  return {
    label: `${way}, ${at(journey.travelDate, journey.travelTime)}`,
    value: [what, ...more].join(". "),
  };
}

const rideLine = ({ direction, transferDate, transferTime }: Ride): HeldFact => ({
  label: `Our car, ${at(transferDate, transferTime)}`,
  value: direction === "arrival" ? "Meets you" : "Takes you",
});

const departureLine = ({
  outcome,
  notedAt,
}: Pick<GuestDeparture, "outcome" | "notedAt">): HeldFact => ({
  label: "Going home",
  value: `Our team wrote on ${formatDay(indiaDay(notedAt))} that you ${LEFT_WORDS[outcome]}`,
});

const LEFT_WORDS = { left: "left", never_came: "did not come" } as const;

/**
 * How a guest travels (D-394): `travel_segments`, `travel_segment_guests`, `transfer_passengers` and `guest_departures`.
 * Whoever is erased is on no journey and in no car any more, and left at no time; a journey nobody is left on goes, with
 * its number, its places and what was noted.
 */
@Injectable()
export class TravelRecord extends GuestRecord {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async held({ projectId, guestId }: HeldGuest): Promise<Held> {
    const [journeys, rides, departures] = await Promise.all([
      this.prisma.travelSegmentGuest.findMany({
        where: { projectId, guestId, deletedAt: null, segment: { deletedAt: null } },
        orderBy: { segment: { travelDate: "asc" } },
        select: { segment: { select: JOURNEY } },
      }),
      this.prisma.transferPassenger.findMany({
        where: { projectId, guestId, deletedAt: null, ride: { deletedAt: null } },
        orderBy: { ride: { transferDate: "asc" } },
        select: { ride: { select: RIDE } },
      }),
      this.prisma.guestDeparture.findMany({
        where: { projectId, guestId, deletedAt: null },
        select: { outcome: true, notedAt: true },
      }),
    ]);
    const facts = [
      ...journeys.map(({ segment }) => journeyLine(segment)),
      ...rides.map(({ ride }) => rideLine(ride)),
      ...departures.map(departureLine),
    ];
    return { parts: [{ title: "How you travel", facts }] };
  }

  async erase({ projectId, people, by, at: now }: GuestErasure, tx: Tx): Promise<void> {
    const theirs = { projectId, guestId: { in: people.map(({ guestId }) => guestId) } };
    const on = await tx.travelSegmentGuest.findMany({
      where: theirs,
      select: { travelSegmentId: true },
    });
    await tx.travelSegmentGuest.deleteMany({ where: theirs });
    await tx.transferPassenger.deleteMany({ where: theirs });
    await tx.guestDeparture.deleteMany({ where: theirs });
    const left = on.map(({ travelSegmentId }) => travelSegmentId);
    await tx.travelSegment.updateMany({
      where: { projectId, id: { in: left }, travellers: { none: {} } },
      data: { ...NO_JOURNEY, deletedAt: now, updatedBy: by },
    });
  }
}

const NO_JOURNEY = {
  number: null,
  fromPlace: null,
  toPlace: null,
  notes: null,
} as const satisfies Prisma.TravelSegmentUncheckedUpdateManyInput;
