import { Injectable } from "@nestjs/common";
import {
  errors,
  type HomesWithoutRoomPage,
  type HomesWithoutRoomQuery,
  type HouseholdRooms,
  type HouseholdStay,
} from "@ampm/core";

import type { Access } from "../../../common/request-context.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { AuditService } from "../../../policy/audit.service.js";
import { listReach } from "../../../policy/list-reach.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { answersInReach, GUESTS } from "../../guests/guest-reach.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { HouseholdRoomsRepository } from "./household-rooms.repository.js";
import { homeCursor, homesAfterCursor, homesOf, namedLike } from "./roomless-homes.js";
import { RoomingRepository } from "./rooming.repository.js";
import { inBoardOrder, toRoomOnBoard } from "./rooming.view.js";

/** Which household of which wedding. */
export interface HomeAt {
  readonly projectId: string;
  readonly householdId: string;
}

const SAID_NOTHING: HouseholdStay = { needsRoom: "unknown", wishes: null };

/**
 * Where a household sleeps (TW-51, TW-55, D-383): the rooms its people are in, whether it wants one and what it asked
 * for, and which homes still have somebody who comes and has no room. That list is worked out each time, never stored.
 */
@Injectable()
export class HouseholdRoomsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly homes: HouseholdRoomsRepository,
    private readonly rooms: RoomingRepository,
    private readonly audit: AuditService,
  ) {}

  async roomless(
    principal: Principal,
    access: Access,
    projectId: string,
    { search, show, cursor, limit }: HomesWithoutRoomQuery,
  ): Promise<HomesWithoutRoomPage> {
    await this.records.require(principal, access, projectId);
    assertReadsGuests(principal);
    const homes = homesOf(await this.homes.roomless(projectId));
    const notNeeded = homes.filter(({ needsRoom }) => needsRoom === "no");
    const waiting = homes.filter(({ needsRoom }) => needsRoom !== "no");
    const shown = { waiting, not_needed: notNeeded }[show];
    const found = search ? shown.filter(namedLike(search)) : shown;
    const after = homesAfterCursor(found, cursor);
    const items = after.slice(0, limit);
    const last = items.at(-1);
    return {
      items,
      nextCursor: last && after.length > limit ? homeCursor(last) : null,
      counts: {
        guests: waiting.reduce((sum, { people }) => sum + people.length, 0),
        notNeeded: notNeeded.length,
      },
    };
  }

  async read(principal: Principal, access: Access, at: HomeAt): Promise<HouseholdRooms> {
    await this.records.require(principal, access, at.projectId);
    assertReadsGuests(principal);
    if (!(await this.homes.isThere(at.projectId, at.householdId))) throw errors.notFound();
    return this.view(principal, at);
  }

  async setStay(
    principal: Principal,
    access: Access,
    at: HomeAt,
    stay: HouseholdStay,
  ): Promise<HouseholdRooms> {
    const { projectId, householdId } = at;
    await this.records.requireOpen(principal, access, projectId);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      if (!(await this.homes.isThere(projectId, householdId, tx))) throw errors.notFound();
      const before = (await this.homes.stay(projectId, householdId, tx)) ?? SAID_NOTHING;
      await this.homes.setStay(projectId, householdId, stay, staffId(principal), tx);
      const of = { entityType: "household_stay", entityId: householdId, projectId } as const;
      const images = { before: asRecorded(before), after: asRecorded(stay) };
      await this.audit.record({ action: "update", ...of, ...images }, tx);
    });
    return this.view(principal, at);
  }

  private async view(
    principal: Principal,
    { projectId, householdId }: HomeAt,
  ): Promise<HouseholdRooms> {
    const answers = answersInReach(principal);
    const [stay, rows, hotels] = await Promise.all([
      this.homes.stay(projectId, householdId),
      this.rooms.list(projectId, answers, householdId),
      this.records.hotelsOf(projectId),
    ]);
    const rooms = rows.map((row) => toRoomOnBoard(row, answers !== null));
    const order = hotels.map(({ id }) => id);
    return { ...(stay ?? SAID_NOTHING), hotels, rooms: inBoardOrder(rooms, order) };
  }
}

/** The people behind these are guests, and the right to those is one of its own. */
function assertReadsGuests(principal: Principal): void {
  if (listReach(principal, `${GUESTS}.read`) === null || answersInReach(principal) === null) {
    throw errors.forbidden("You cannot see this wedding’s guests");
  }
}

/** What a household asked for may say how somebody is, so the log keeps only that there is something. */
const asRecorded = ({ needsRoom, wishes }: HouseholdStay) => ({
  needsRoom,
  hasWishes: wishes !== null,
});
