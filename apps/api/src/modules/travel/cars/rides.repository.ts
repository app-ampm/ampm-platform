import { Injectable } from "@nestjs/common";
import { expectedAt, type Journey, type RideRequest, type TravelDirection } from "@ampm/core";

import { newId } from "../../../db/new-id.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { clockTime, isoDay, storedDay, storedTime } from "../../../db/stored-times.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { Answers } from "../../guests/guest-rows.js";
import { placedGuest } from "../../guests/who-comes.js";

type Tx = Prisma.TransactionClient;

const STANDS = { deletedAt: null } as const;

/** The journeys somebody is on that stand: one each way at most. */
const ON_JOURNEYS = {
  where: { deletedAt: null, segment: { deletedAt: null, status: "planned" } },
  select: {
    segment: {
      select: {
        ...{ direction: true, mode: true, number: true, fromPlace: true, toPlace: true },
        ...{ travelDate: true, travelTime: true, lateMinutes: true, arrivedAt: true },
      },
    },
  },
} as const satisfies Prisma.Guest$travelsArgs;

/** A ride as this reader sees it: whether its people still come is a right of its own (`answersInReach`). */
const seen = (answers: Answers) =>
  ({
    id: true,
    vehicleId: true,
    direction: true,
    transferDate: true,
    transferTime: true,
    durationMinutes: true,
    notes: true,
    passengers: {
      where: { deletedAt: null },
      orderBy: [
        { guest: { household: { name: "asc" } } },
        { guest: { isGroupPrimary: "desc" } },
        { guestId: "asc" },
      ],
      select: {
        plannedDate: true,
        plannedTime: true,
        guest: { select: { ...placedGuest(answers), travels: ON_JOURNEYS } },
      },
    },
  }) as const satisfies Prisma.TransferSelect;

export type RideRow = Prisma.TransferGetPayload<{ select: ReturnType<typeof seen> }>;

/** Somebody who may be put in a car, with the journeys they are on. */
const RIDER = {
  id: true,
  ageBand: true,
  travels: ON_JOURNEYS,
} as const satisfies Prisma.GuestSelect;
export type RiderRow = Prisma.GuestGetPayload<{ select: typeof RIDER }>;

/** When somebody travels, as far as a car goes by it; null while they are on no journey, or nobody knows the time. */
export interface JourneyTime {
  readonly plannedDate: Date | null;
  readonly plannedTime: Date | null;
}

/** Somebody as they are put in a car, with their journey as it is then. */
export interface Boarding extends JourneyTime {
  readonly guestId: string;
}

const toStore = ({ carId, direction, date, time, minutes, notes }: RideRequest) => ({
  vehicleId: carId,
  direction,
  transferDate: storedDay(date),
  transferTime: storedTime(time),
  durationMinutes: minutes,
  notes,
});

/** Queries on `transfers` and who is in them. The caller has shown that it reaches the wedding. */
@Injectable()
export class RidesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The rides of a wedding, the soonest first. */
  list(projectId: string, answers: Answers, tx: Tx = this.prisma): Promise<RideRow[]> {
    return tx.transfer.findMany({
      where: { projectId, ...STANDS },
      orderBy: [{ transferDate: "asc" }, { transferTime: "asc" }, { id: "asc" }],
      select: seen(answers),
    });
  }

  /** Those of these guests who are on the wedding's list. */
  riders(projectId: string, ids: readonly string[], tx: Tx): Promise<RiderRow[]> {
    const where = { projectId, id: { in: [...ids] }, deletedAt: null };
    return tx.guest.findMany({ where, select: RIDER });
  }

  async add(projectId: string, ride: RideRequest, actorId: string, tx: Tx): Promise<string> {
    const id = newId();
    await tx.transfer.create({ data: { id, projectId, ...toStore(ride), createdBy: actorId } });
    return id;
  }

  async update(id: string, ride: RideRequest, actorId: string, tx: Tx): Promise<void> {
    await tx.transfer.update({ where: { id }, data: { ...toStore(ride), updatedBy: actorId } });
  }

  async remove(id: string, actorId: string, tx: Tx): Promise<void> {
    const data = { deletedAt: new Date(), updatedBy: actorId };
    await tx.transfer.update({ where: { id }, data });
  }

  /**
   * Puts exactly these people on a ride, for their journeys as they now are. Whoever was told of and whose journey is
   * still the one it was (they said no, and keep their seat) is not told of again.
   */
  async setPeople(
    { projectId, rideId }: { readonly projectId: string; readonly rideId: string },
    people: readonly Boarding[],
    actorId: string,
    tx: Tx,
  ): Promise<void> {
    const here = { projectId, transferId: rideId };
    const before = await tx.transferPassenger.findMany({
      where: here,
      select: { guestId: true, plannedDate: true, plannedTime: true, changeToldAt: true },
    });
    const toldOf = (person: Boarding): Date | null => {
      const was = before.find(({ guestId }) => guestId === person.guestId);
      return was && isSameTime(was, person) ? was.changeToldAt : null;
    };
    await tx.transferPassenger.deleteMany({ where: here });
    await tx.transferPassenger.createMany({
      data: people.map((person) => ({
        ...{ id: newId(), ...here, ...person },
        ...{ changeToldAt: toldOf(person), createdBy: actorId },
      })),
    });
  }

  /** Takes these people off a ride; whoever stays was not looked at again. */
  async takeOff(rideId: string, guestIds: readonly string[], tx: Tx): Promise<void> {
    const where = { transferId: rideId, guestId: { in: [...guestIds] } };
    await tx.transferPassenger.deleteMany({ where });
  }

  /** How many rides each of the team planned, for whoever looks again at a large change (D-327). */
  async standing(
    projectId: string,
    tx: Tx,
  ): Promise<{ readonly rides: number; readonly createdBy: string | null }[]> {
    const rows = await tx.transfer.groupBy({
      by: ["createdBy"],
      where: { projectId, ...STANDS },
      _count: { _all: true },
      orderBy: { createdBy: "asc" },
    });
    return rows.map(({ createdBy, _count }) => ({ rides: _count._all, createdBy }));
  }
}

const asText = ({ plannedDate, plannedTime }: JourneyTime): string =>
  `${plannedDate?.toISOString() ?? ""} ${plannedTime?.toISOString() ?? ""}`;

/** Whether two journeys are on one day at one time, or neither is one. */
export const isSameTime = (one: JourneyTime, other: JourneyTime): boolean =>
  asText(one) === asText(other);

type RiderSegment = RiderRow["travels"][number]["segment"];

/** When somebody's flight or train is expected as it now stands: one that is late is one at another time (D-390). */
export const expectedOf = (own: RiderSegment): Pick<Journey, "date" | "time"> =>
  expectedAt({
    date: isoDay(own.travelDate),
    time: own.travelTime && clockTime(own.travelTime),
    lateBy: own.lateMinutes,
  });

const segmentThatWay = ({ travels }: Pick<RiderRow, "travels">, wanted: TravelDirection) =>
  travels.find(({ segment }) => segment.direction === wanted)?.segment;

/** Somebody's journey that way, as a ride remembers it. */
export function journeyThatWay(
  rider: Pick<RiderRow, "travels">,
  wanted: TravelDirection,
): JourneyTime {
  const own = segmentThatWay(rider, wanted);
  if (!own) return { plannedDate: null, plannedTime: null };
  const { date, time } = expectedOf(own);
  return { plannedDate: storedDay(date), plannedTime: time === null ? null : storedTime(time) };
}

/** Whether they are here already, so that nothing about their seat is left to look at. */
export const isHere = (rider: Pick<RiderRow, "travels">, wanted: TravelDirection): boolean =>
  (segmentThatWay(rider, wanted)?.arrivedAt ?? null) !== null;
