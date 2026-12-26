import { Injectable } from "@nestjs/common";
import { type TravelDirection } from "@ampm/core";

import { newId } from "../../db/new-id.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { Answers } from "../guests/guest-rows.js";
import type { GuestOfHome } from "../guests/homes-by-name.js";
import { COMES, placedGuest } from "../guests/who-comes.js";

type Tx = Prisma.TransactionClient;

/** A journey as this reader sees it: whether its people still come is a right of its own (`answersInReach`). */
const seen = (answers: Answers) =>
  ({
    id: true,
    direction: true,
    mode: true,
    number: true,
    fromPlace: true,
    toPlace: true,
    travelDate: true,
    travelTime: true,
    lateMinutes: true,
    arrivedAt: true,
    needsPickup: true,
    notes: true,
    status: true,
    household: { select: { id: true, name: true } },
    travellers: {
      where: { deletedAt: null },
      orderBy: [{ guest: { isGroupPrimary: "desc" } }, { guestId: "asc" }],
      select: { guest: { select: placedGuest(answers) } },
    },
  }) as const satisfies Prisma.TravelSegmentSelect;

export type JourneyRow = Prisma.TravelSegmentGetPayload<{ select: ReturnType<typeof seen> }>;

/** What the team writes of a journey, without whose it is and who is on it. */
export type JourneyData = Pick<
  Prisma.TravelSegmentUncheckedCreateInput,
  | "mode"
  | "number"
  | "fromPlace"
  | "toPlace"
  | "travelDate"
  | "travelTime"
  | "lateMinutes"
  | "needsPickup"
  | "notes"
>;

/** One that was called off is on no list and counts nowhere. */
const STANDS = { deletedAt: null, status: "planned" } as const;

export interface HomeAt {
  readonly projectId: string;
  readonly householdId: string;
}

/** Queries on `travel_segments` and who is on them. The caller has shown that it reaches the wedding. */
@Injectable()
export class TravelRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The journeys of a wedding that stand, or those of one household, the soonest first. */
  list(
    projectId: string,
    answers: Answers,
    familyGroupId?: string,
    tx: Tx = this.prisma,
  ): Promise<JourneyRow[]> {
    return tx.travelSegment.findMany({
      where: { projectId, ...STANDS, ...(familyGroupId && { familyGroupId }) },
      orderBy: [
        { travelDate: "asc" },
        { travelTime: { sort: "asc", nulls: "last" } },
        { household: { name: "asc" } },
        { id: "asc" },
      ],
      select: seen(answers),
    });
  }

  /** These journeys of the wedding, whatever became of them. */
  some(
    projectId: string,
    ids: readonly string[],
    answers: Answers,
    tx: Tx = this.prisma,
  ): Promise<JourneyRow[]> {
    const where = { projectId, id: { in: [...ids] }, deletedAt: null };
    return tx.travelSegment.findMany({ where, select: seen(answers) });
  }

  /** Whose these journeys are; one that is gone isn't there. */
  async titles(
    projectId: string,
    ids: readonly string[],
  ): Promise<{ id: string; title: string }[]> {
    const rows = await this.prisma.travelSegment.findMany({
      where: { id: { in: [...ids] }, projectId, deletedAt: null },
      select: { id: true, household: { select: { name: true } } },
    });
    return rows.map(({ id, household }) => ({ id, title: household.name }));
  }

  /** The journeys that way these people are on already, but for one. */
  journeysOf(
    projectId: string,
    { direction, guestIds, but }: { direction: TravelDirection; guestIds: string[]; but?: string },
    tx: Tx,
  ): Promise<JourneyRow[]> {
    const theirs = { travellers: { some: { deletedAt: null, guestId: { in: guestIds } } } };
    return tx.travelSegment.findMany({
      where: { projectId, ...STANDS, direction, ...(but && { id: { not: but } }), ...theirs },
      select: seen(null),
    });
  }

  /** Everybody of a household who is on the guest list, the main contact first; null when there is no such home. */
  async peopleOf({ projectId, householdId }: HomeAt, answers: Answers, tx: Tx = this.prisma) {
    const home = await tx.familyGroup.findFirst({
      where: { id: householdId, projectId, deletedAt: null },
      select: {
        guests: {
          where: { deletedAt: null },
          orderBy: [{ isGroupPrimary: "desc" }, { id: "asc" }],
          select: placedGuest(answers),
        },
      },
    });
    return home?.guests ?? null;
  }

  async add(
    { projectId, householdId }: HomeAt,
    direction: TravelDirection,
    journey: JourneyData,
    actorId: string | null,
    tx: Tx,
  ): Promise<string> {
    const id = newId();
    const of = { id, projectId, familyGroupId: householdId, direction };
    await tx.travelSegment.create({ data: { ...of, ...journey, createdBy: actorId } });
    return id;
  }

  async update(id: string, journey: JourneyData, actorId: string, tx: Tx): Promise<void> {
    await tx.travelSegment.update({ where: { id }, data: { ...journey, updatedBy: actorId } });
  }

  /** Says when they were seen here, or that they are not here yet. */
  async setArrived(id: string, at: Date | null, actorId: string, tx: Tx): Promise<void> {
    const data = { arrivedAt: at, arrivedBy: at && actorId, updatedBy: actorId };
    await tx.travelSegment.update({ where: { id }, data });
  }

  async setLate(id: string, minutes: number | null, actorId: string, tx: Tx): Promise<void> {
    await tx.travelSegment.update({
      where: { id },
      data: { lateMinutes: minutes, updatedBy: actorId },
    });
  }

  async cancel(id: string, actorId: string, tx: Tx): Promise<void> {
    const data = { status: "cancelled", updatedBy: actorId } as const;
    await tx.travelSegment.update({ where: { id }, data });
  }

  /** Puts exactly these people on a journey. */
  async setPeople(
    { projectId, journeyId }: { readonly projectId: string; readonly journeyId: string },
    guestIds: readonly string[],
    actorId: string | null,
    tx: Tx,
  ): Promise<void> {
    const here = { travelSegmentId: journeyId, projectId };
    const theirs = { ...here, guestId: { in: [...guestIds] } };
    await tx.travelSegmentGuest.deleteMany({ where: { ...here, NOT: theirs } });
    await tx.travelSegmentGuest.createMany({
      data: guestIds.map((guestId) => ({ id: newId(), ...here, guestId, createdBy: actorId })),
      skipDuplicates: true,
    });
  }

  /** Everybody who comes and is on no journey that way, the main contact of each household first. */
  missing(projectId: string, direction: TravelDirection): Promise<GuestOfHome[]> {
    return this.prisma.$queryRaw<GuestOfHome[]>`
      SELECT g.id AS "guestId", g.first_name AS "firstName", g.last_name AS "lastName", g.age_band AS "ageBand",
        h.id AS "householdId", h.name AS "householdName"
      FROM guests g
      JOIN family_groups h ON h.id = g.family_group_id AND h.deleted_at IS NULL
      WHERE g.project_id = ${projectId}::uuid AND g.deleted_at IS NULL
        AND ${COMES}
        AND NOT EXISTS (SELECT 1 FROM travel_segment_guests t
          JOIN travel_segments s ON s.id = t.travel_segment_id AND s.deleted_at IS NULL AND s.status <> 'cancelled'
          WHERE t.guest_id = g.id AND t.deleted_at IS NULL AND s.direction::text = ${direction})
      ORDER BY g.is_group_primary DESC, g.id`;
  }

  /** How many journeys each of the team wrote down, for whoever looks again at a large change (D-327). */
  async standing(
    projectId: string,
    tx: Tx,
  ): Promise<{ readonly journeys: number; readonly createdBy: string | null }[]> {
    const rows = await tx.travelSegment.groupBy({
      by: ["createdBy"],
      where: { projectId, ...STANDS },
      _count: { _all: true },
      orderBy: { createdBy: "asc" },
    });
    return rows.map(({ createdBy, _count }) => ({ journeys: _count._all, createdBy }));
  }
}
