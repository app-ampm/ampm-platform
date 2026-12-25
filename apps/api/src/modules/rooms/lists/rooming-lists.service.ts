import { Injectable } from "@nestjs/common";
import {
  errors,
  indiaDay,
  type GiveRoomingListRequest,
  type HotelRoomingList,
  type RoomingListFile,
  type RoomOnBoard,
  type WeddingRoomingLists,
} from "@ampm/core";

import type { Access } from "../../../common/request-context.js";
import { workbookOf } from "../../../common/workbook/workbook.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { AuditService } from "../../../policy/audit.service.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { EVERY_ANSWER } from "../../guests/who-comes.js";
import { slugify } from "../../hotels/hotel-import.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { RoomingRepository } from "../board/rooming.repository.js";
import { toRoomOnBoard } from "../board/rooming.view.js";
import { asStored, guestsIn, listedRooms } from "./listed-rooms.js";
import { roomingListSheet } from "./rooming-list-sheet.js";
import { RoomingListsRepository } from "./rooming-lists.repository.js";
import { toHotelList } from "./rooming-lists.view.js";

const ENTITY = "rooming_list";

/** Which list of which wedding. */
export interface ListAt {
  readonly projectId: string;
  readonly listId: string;
}

/**
 * The list each hotel gets of who sleeps in its rooms (TW-55, AC-30.4, D-385). Somebody takes it as a file and sends it
 * by their own way; that the hotel has it is written down after. What is on it is the same whoever takes it: the rooms
 * the hospitality team confirmed, without those who said no.
 */
@Injectable()
export class RoomingLists {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly rooms: RoomingRepository,
    private readonly lists: RoomingListsRepository,
    private readonly audit: AuditService,
  ) {}

  async read(
    principal: Principal,
    access: Access,
    projectId: string,
  ): Promise<WeddingRoomingLists> {
    await this.records.require(principal, access, projectId);
    return this.view(projectId);
  }

  /** Takes a hotel's list as it is now, and keeps which rooms were on it. The file is in the audit log (§9). */
  async take(
    principal: Principal,
    access: Access,
    projectId: string,
    hotelId: string,
  ): Promise<RoomingListFile> {
    const { code } = await this.records.require(principal, access, projectId);
    await this.records.requireOpen(principal, access, projectId);
    const hotel = (await this.records.hotelsOf(projectId)).find(({ id }) => id === hotelId);
    if (!hotel) throw errors.notFound();
    const rooms = listedRooms(
      (await this.onBoard(projectId)).filter((one) => one.hotelId === hotelId),
    );
    if (rooms.length === 0) throw errors.conflict("No room at this hotel is confirmed yet.");
    const bytes = await workbookOf([roomingListSheet(rooms)]);
    const rowCount = rooms.length;
    const guests = guestsIn(rooms);
    const takenAt = new Date();
    const listId = await this.prisma.$transaction(async (tx) => {
      const taken = { takenAt, takenBy: staffId(principal) };
      const size = { roomCount: rowCount, guestCount: guests };
      const id = await this.lists.add(
        { projectId, hotelId, rooms: asStored(rooms), ...size, ...taken },
        tx,
      );
      const event = { action: "export", entityType: ENTITY, entityId: id, projectId } as const;
      await this.audit.record({ ...event, after: { hotelId, rowCount, guests } }, tx);
      return id;
    });
    return {
      listId,
      fileName: `${code.toLowerCase()}-rooms-${slugify(hotel.name)}-${indiaDay(takenAt)}.xlsx`,
      workbook: bytes.toString("base64"),
      rowCount,
    };
  }

  /** Writes down that a hotel has a list, and who there. */
  async give(
    principal: Principal,
    access: Access,
    { projectId, listId }: ListAt,
    { givenTo }: GiveRoomingListRequest,
  ): Promise<WeddingRoomingLists> {
    await this.records.requireOpen(principal, access, projectId);
    await this.prisma.$transaction(async (tx) => {
      const list = await this.lists.find(projectId, listId, tx);
      if (!list) throw errors.notFound();
      const isGiven = await this.lists.give(listId, { givenTo, givenBy: staffId(principal) }, tx);
      if (!isGiven) throw errors.conflict("Somebody wrote down already who has this list.");
      const event = { action: "update", entityType: ENTITY, entityId: listId, projectId } as const;
      await this.audit.record({ ...event, after: { hotelId: list.hotelId, givenTo } }, tx);
    });
    return this.view(projectId);
  }

  private async view(projectId: string): Promise<WeddingRoomingLists> {
    const [hotels, rooms, rows] = await Promise.all([
      this.records.hotelsOf(projectId),
      this.onBoard(projectId),
      this.lists.list(projectId),
    ]);
    return {
      hotels: hotels.flatMap(({ id, name }): HotelRoomingList[] => {
        const here = rooms.filter(({ hotelId }) => hotelId === id);
        const taken = rows.filter(({ hotelId }) => hotelId === id);
        if (here.length + taken.length === 0) return [];
        return [toHotelList({ id, name }, here, taken)];
      }),
    };
  }

  /** Every room of the board with what its guests answered, whoever asks: a list has nobody on it who said no. */
  private async onBoard(projectId: string): Promise<RoomOnBoard[]> {
    const rows = await this.rooms.list(projectId, EVERY_ANSWER);
    return rows.map((row) => toRoomOnBoard(row, true));
  }
}
