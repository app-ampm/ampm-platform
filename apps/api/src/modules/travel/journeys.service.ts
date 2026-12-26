import { Injectable } from "@nestjs/common";
import {
  errors,
  indiaDay,
  lateFrom,
  tripsOf,
  type Journey,
  type JourneyAddRequest,
  type JourneyArrivedRequest,
  type JourneyLateRequest,
  type JourneyUpdateRequest,
  type TravelDirection,
} from "@ampm/core";

import type { FromList } from "../../common/as-seen.js";
import { changesOf, isChanged } from "../../common/changes.js";
import type { Access } from "../../common/request-context.js";
import { whenItHappened } from "../../common/when-it-happened.js";
import { PrismaService } from "../../db/prisma.service.js";
import { clockTime, isoDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { answersInReach } from "../guests/guest-reach.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { JOURNEY } from "./travel-keys.js";
import { TravelRepository, type HomeAt, type JourneyRow } from "./travel.repository.js";
import { journeyAsSent, journeyToStore, toJourney, type JourneySent } from "./travel.view.js";

type Tx = Prisma.TransactionClient;

/** Which journey of which wedding. */
export interface JourneyAt {
  readonly projectId: string;
  readonly journeyId: string;
}

/** They are here, or not after all; from a phone's list with the time it was pressed (D-413). */
export interface JourneyArrival extends JourneyArrivedRequest, FromList {
  readonly happenedAt?: string;
}

/** A change, with everything it needs to be written: who makes it, and in which transaction. */
interface Write {
  readonly projectId: string;
  readonly actorId: string;
  readonly tx: Tx;
}

const GONE = "One of these guests is no longer in this household. Look at it again.";
const NOT_THEIR_DAY = "They come on another day. If they came early, change their day first.";
const NO_TIME = "Nobody has written down their time yet. Put that in first.";
const HERE =
  "They are here already. Say that they are not here yet before you change how they come.";
const idsOn = (row: JourneyRow): string[] => row.travellers.map(({ guest }) => guest.id);
const isSameList = (one: readonly string[], other: readonly string[]): boolean =>
  one.length === other.length && one.every((id) => other.includes(id));

/**
 * What the team writes down of how guests travel (TW-56, D-386). A guest comes once and goes home once: whoever is put
 * on a journey leaves the one they were on that way, and one that nobody is on any more is called off.
 */
@Injectable()
export class Journeys {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly travel: TravelRepository,
    private readonly audit: AuditService,
  ) {}

  add(
    principal: Principal,
    access: Access,
    projectId: string,
    { householdId, direction, guestIds, ...sent }: JourneyAddRequest,
  ): Promise<Journey[]> {
    return this.write(principal, access, projectId, async (write) => {
      const home = { projectId, householdId };
      await this.assertOfHome(home, guestIds, write.tx);
      const left = await this.leave({ direction, guestIds }, write);
      const { actorId, tx } = write;
      const id = await this.travel.add(home, direction, journeyToStore(sent), actorId, tx);
      await this.travel.setPeople({ projectId, journeyId: id }, guestIds, actorId, tx);
      const after = { ...asRecorded(sent), direction, householdId, guestIds };
      await this.record({ action: "create", journeyId: id, after }, write);
      return [id, ...left];
    });
  }

  update(
    principal: Principal,
    access: Access,
    { projectId, journeyId }: JourneyAt,
    { guestIds, ...request }: JourneyUpdateRequest,
  ): Promise<Journey[]> {
    return this.write(principal, access, projectId, async (write) => {
      const row = await this.toChange({ projectId, journeyId }, write.tx);
      const before = journeyAsSent(row);
      const changed = changesOf<Omit<JourneyUpdateRequest, "guestIds">>(before, request);
      const people = guestIds && !isSameList(guestIds, idsOn(row)) ? guestIds : null;
      const left = people ? await this.change(row, people, write) : [];
      if (!isChanged(changed)) return [journeyId, ...left];
      const after: JourneySent = { ...before, ...changed.after };
      // How late it is was said of the time it had.
      const isRetimed = after.date !== before.date || after.time !== before.time;
      const stored = { ...journeyToStore(after), ...(isRetimed && { lateMinutes: null }) };
      await this.travel.update(journeyId, stored, write.actorId, write.tx);
      const images = { before: asRecorded(before), after: asRecorded(after) };
      await this.record({ action: "update", journeyId, ...images }, write);
      return [journeyId, ...left];
    });
  }

  /** Calls one off: its people have then not said how they travel. */
  cancel(principal: Principal, access: Access, at: JourneyAt): Promise<Journey[]> {
    return this.write(principal, access, at.projectId, async (write) => {
      const row = await this.toChange(at, write.tx);
      await this.callOff(row, write);
      return [row.id];
    });
  }

  /** Says that those on it are here, or takes that back (D-390). Pressed twice, the first time stands. */
  arrive(
    principal: Principal,
    access: Access,
    at: JourneyAt,
    { isHere, happenedAt, writeDown }: JourneyArrival,
  ): Promise<Journey[]> {
    return this.write(principal, access, at.projectId, async (write) => {
      await writeDown?.(write.tx);
      const row = await this.open(at, write.tx);
      if (row.direction !== "arrival") throw errors.notFound();
      if (isHere === (row.arrivedAt !== null)) return [row.id];
      const when = whenItHappened(happenedAt, new Date());
      if (isHere && isoDay(row.travelDate) > indiaDay(when)) {
        throw errors.conflict(NOT_THEIR_DAY);
      }
      const arrivedAt = isHere ? when : null;
      await this.travel.setArrived(row.id, arrivedAt, write.actorId, write.tx);
      const images = { before: { arrivedAt: row.arrivedAt }, after: { arrivedAt } };
      await this.record({ action: "update", journeyId: row.id, ...images }, write);
      return [row.id];
    });
  }

  /** Says when a flight, a train or a drive is expected now, for every household on it that is not here yet (D-390). */
  delay(
    principal: Principal,
    access: Access,
    at: JourneyAt,
    { time }: JourneyLateRequest,
  ): Promise<Journey[]> {
    return this.write(principal, access, at.projectId, async (write) => {
      const row = await this.toChange(at, write.tx);
      if (row.travelTime === null) throw errors.conflict(NO_TIME);
      const lateBy = time === null ? null : lateFrom(clockTime(row.travelTime), time);
      const together = await this.togetherWith(row, write);
      const changed = together.filter((each) => each.lateBy !== lateBy);
      for (const { id: journeyId, lateBy: was } of changed) {
        await this.travel.setLate(journeyId, lateBy, write.actorId, write.tx);
        const images = { before: { lateBy: was }, after: { lateBy } };
        await this.record({ action: "update", journeyId, ...images }, write);
      }
      return [row.id, ...changed.map(({ id }) => id).filter((id) => id !== row.id)];
    });
  }

  /** Runs a change in the transaction that holds the wedding, and answers with the journeys it touched, its own first. */
  private async write(
    principal: Principal,
    access: Access,
    projectId: string,
    change: (write: Write) => Promise<string[]>,
  ): Promise<Journey[]> {
    await this.records.requireOpen(principal, access, projectId);
    const actorId = staffId(principal);
    const ids = await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      return change({ projectId, actorId, tx });
    });
    const answers = answersInReach(principal);
    const rows = await this.travel.some(projectId, ids, answers);
    return rows
      .sort((one, other) => ids.indexOf(one.id) - ids.indexOf(other.id))
      .map((row) => toJourney(row, answers !== null));
  }

  private async open({ projectId, journeyId }: JourneyAt, tx: Tx): Promise<JourneyRow> {
    const [row] = await this.travel.some(projectId, [journeyId], null, tx);
    if (!row || row.status === "cancelled") throw errors.notFound();
    return row;
  }

  /** One whose people are not here yet: how somebody came is not changed after they did. */
  private async toChange(at: JourneyAt, tx: Tx): Promise<JourneyRow> {
    const row = await this.open(at, tx);
    assertNotHere(row);
    return row;
  }

  /** The journeys on the same flight or train, its own among them, but for those whose people are here. */
  private async togetherWith(row: JourneyRow, { projectId, tx }: Write): Promise<Journey[]> {
    const rows = await this.travel.list(projectId, null, undefined, tx);
    const trip = tripsOf(rows.map((each) => toJourney(each, false))).find(({ journeys }) =>
      journeys.some(({ id }) => id === row.id),
    );
    return (trip?.journeys ?? []).filter(({ arrivedAt }) => arrivedAt === null);
  }

  /** Puts other people on a journey, and answers with those they left for it. */
  private async change(row: JourneyRow, guestIds: string[], write: Write): Promise<string[]> {
    const home = { projectId: write.projectId, householdId: row.household.id };
    await this.assertOfHome(home, guestIds, write.tx);
    const left = await this.leave({ direction: row.direction, guestIds, but: row.id }, write);
    await this.setPeople(row, guestIds, write);
    return left;
  }

  /** Takes them off the journeys they are on that way. */
  private async leave(
    going: { direction: TravelDirection; guestIds: string[]; but?: string },
    write: Write,
  ): Promise<string[]> {
    const theirs = await this.travel.journeysOf(write.projectId, going, write.tx);
    for (const row of theirs) {
      assertNotHere(row);
      const staying = row.travellers
        .filter(({ guest }) => guest.deletedAt === null && !going.guestIds.includes(guest.id))
        .map(({ guest }) => guest.id);
      if (staying.length === 0) await this.callOff(row, write);
      else await this.setPeople(row, staying, write);
    }
    return theirs.map(({ id }) => id);
  }

  private async setPeople(row: JourneyRow, guestIds: string[], write: Write): Promise<void> {
    const { projectId, actorId, tx } = write;
    await this.travel.setPeople({ projectId, journeyId: row.id }, guestIds, actorId, tx);
    const images = { before: { guestIds: idsOn(row) }, after: { guestIds } };
    await this.record({ action: "update", journeyId: row.id, ...images }, write);
  }

  private async callOff(row: JourneyRow, write: Write): Promise<void> {
    await this.travel.cancel(row.id, write.actorId, write.tx);
    const images = { before: { status: row.status }, after: { status: "cancelled" } };
    await this.record({ action: "update", journeyId: row.id, ...images }, write);
  }

  private async assertOfHome(at: HomeAt, guestIds: readonly string[], tx: Tx): Promise<void> {
    const people = await this.travel.peopleOf(at, null, tx);
    if (!people) throw errors.notFound();
    const known = new Set(people.map(({ id }) => id));
    if (guestIds.some((id) => !known.has(id))) throw errors.conflict(GONE);
  }

  /** The history of a journey names its people by id, and of a note only that there is one. */
  private record(
    {
      journeyId: entityId,
      ...event
    }: { action: "create" | "update"; journeyId: string } & {
      readonly before?: object;
      readonly after: object;
    },
    { projectId, tx }: Write,
  ): Promise<void> {
    return this.audit.record({ entityType: JOURNEY, entityId, projectId, ...event }, tx);
  }
}

function assertNotHere({ arrivedAt }: Pick<JourneyRow, "arrivedAt">): void {
  if (arrivedAt !== null) throw errors.conflict(HERE);
}

const asRecorded = ({ notes, ...journey }: JourneySent) => ({
  ...journey,
  hasNotes: notes !== null,
});
