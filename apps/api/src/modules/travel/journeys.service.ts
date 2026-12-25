import { Injectable } from "@nestjs/common";
import {
  errors,
  type Journey,
  type JourneyAddRequest,
  type JourneyUpdateRequest,
  type TravelDirection,
} from "@ampm/core";

import { changesOf, isChanged } from "../../common/changes.js";
import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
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

/** A change, with everything it needs to be written: who makes it, and in which transaction. */
interface Write {
  readonly projectId: string;
  readonly actorId: string;
  readonly tx: Tx;
}

const GONE = "One of these guests is no longer in this household. Look at it again.";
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
      const row = await this.open({ projectId, journeyId }, write.tx);
      const before = journeyAsSent(row);
      const changed = changesOf<Omit<JourneyUpdateRequest, "guestIds">>(before, request);
      const people = guestIds && !isSameList(guestIds, idsOn(row)) ? guestIds : null;
      const left = people ? await this.change(row, people, write) : [];
      if (!isChanged(changed)) return [journeyId, ...left];
      const after: JourneySent = { ...before, ...changed.after };
      await this.travel.update(journeyId, journeyToStore(after), write.actorId, write.tx);
      const images = { before: asRecorded(before), after: asRecorded(after) };
      await this.record({ action: "update", journeyId, ...images }, write);
      return [journeyId, ...left];
    });
  }

  /** Calls one off: its people have then not said how they travel. */
  cancel(principal: Principal, access: Access, at: JourneyAt): Promise<Journey[]> {
    return this.write(principal, access, at.projectId, async (write) => {
      const row = await this.open(at, write.tx);
      await this.callOff(row, write);
      return [row.id];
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

const asRecorded = ({ notes, ...journey }: JourneySent) => ({
  ...journey,
  hasNotes: notes !== null,
});
