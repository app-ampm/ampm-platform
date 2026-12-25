import { Injectable } from "@nestjs/common";
import { errors, type ClientHouseholdRooms, type ClientRooms, type RoomOnBoard } from "@ampm/core";

import type { Principal } from "../../../policy/principal.types.js";
import { ClientGuestsService } from "../../guests/family/client-guests.service.js";
import { GuestSettingsRepository } from "../../guests/guest-settings.repository.js";
import { EVERY_ANSWER } from "../../guests/who-comes.js";
import { ClientWeddingsService } from "../../projects/client-weddings.service.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { HouseholdRoomsRepository } from "../board/household-rooms.repository.js";
import type { HomeAt } from "../board/household-rooms.service.js";
import { RoomingRepository } from "../board/rooming.repository.js";
import { toRoomOnBoard } from "../board/rooming.view.js";
import { roomlessHomes } from "../board/roomless-homes.js";
import { RoomBlocksRepository } from "../room-blocks.repository.js";
import { toClientHouseholdRooms, toClientRoomNumbers } from "./client-rooms.view.js";

/**
 * Where a wedding's guests sleep, for its own family (CP-31, CP-32, permission-matrix §6 "Rooming", D-385): how many
 * rooms are given out, and which kind each household has. They read it with their guests, once AMPM shows them those,
 * and only rooms the hospitality team has confirmed. A demo prospect has none of it.
 */
@Injectable()
export class ClientRoomsService {
  constructor(
    private readonly weddings: ClientWeddingsService,
    private readonly records: WeddingRecords,
    private readonly settings: GuestSettingsRepository,
    private readonly guests: ClientGuestsService,
    private readonly blocks: RoomBlocksRepository,
    private readonly rooms: RoomingRepository,
    private readonly homes: HouseholdRoomsRepository,
  ) {}

  async numbers(principal: Principal, projectId: string): Promise<ClientRooms> {
    if (principal.type !== "client") throw errors.notFound();
    await this.weddings.requireOwn(principal, projectId);
    if (!(await this.settings.isShownToFamily(projectId))) return { numbers: null };
    const [hotels, blocks, rooms, roomless] = await Promise.all([
      this.records.hotelsOf(projectId),
      this.blocks.list(projectId),
      this.onBoard(projectId),
      this.homes.roomless(projectId),
    ]);
    return {
      numbers: toClientRoomNumbers({ hotels, blocks, rooms, roomless: roomlessHomes(roomless) }),
    };
  }

  /** One household, which `ClientGuestsService` has shown to be theirs to read. */
  async household(principal: Principal, at: HomeAt): Promise<ClientHouseholdRooms> {
    const household = await this.guests.household(principal, at);
    const [hotels, rooms, stay] = await Promise.all([
      this.records.hotelsOf(at.projectId),
      this.onBoard(at.projectId, at.householdId),
      this.homes.stay(at.projectId, at.householdId),
    ]);
    const isElsewhere = stay?.needsRoom === "no";
    return toClientHouseholdRooms(household, rooms, { hotels, isElsewhere });
  }

  private async onBoard(projectId: string, householdId?: string): Promise<RoomOnBoard[]> {
    const rows = await this.rooms.list(projectId, EVERY_ANSWER, householdId);
    return rows.map((row) => toRoomOnBoard(row, true));
  }
}
