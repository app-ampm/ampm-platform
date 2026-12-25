import { Injectable } from "@nestjs/common";
import {
  errors,
  type WeddingHotelAddRequest,
  type WeddingHotelUpdateRequest,
  type WeddingPlaces,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { functionsHeldAt } from "../../db/wedding-functions.js";
import { roomsHeldAt, roomsOnBoardAt } from "../../db/wedding-rooms.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { LargeChanges } from "../changes/large-changes.service.js";
import { SavedHotelLinks } from "../hotels/saved-hotel-links.service.js";
import {
  WeddingHotelsRepository,
  type LockedWedding,
  type WeddingHotelRow,
} from "./wedding-hotels.repository.js";
import { WeddingPlacesService } from "./wedding-places.service.js";
import { roomsStillHeldAt, roomsStillOnBoard, stillHeldAt } from "./wedding-places.view.js";
import { WeddingProjectsRepository } from "./wedding-projects.repository.js";
import { WeddingRecords } from "./wedding-records.service.js";

/** One change of a wedding's hotels: whose, by whom, and the transaction it is written in. */
interface Change {
  readonly projectId: string;
  readonly actorId: string;
  readonly wedding: LockedWedding;
  readonly tx: Prisma.TransactionClient;
}

interface AuditedHotel {
  readonly action: "create" | "update" | "delete";
  readonly id: string;
  readonly before?: Record<string, unknown>;
  readonly after?: Record<string, unknown>;
}

const isMain = ({ hotelRole }: WeddingHotelRow): boolean => hotelRole === "primary";

const placeOf = ({ hotel, hotelRole }: WeddingHotelRow) => ({ hotelId: hotel.id, hotelRole });

/**
 * A wedding's hotels (TW-33, D-311). It has one main hotel at most: making another the main one leaves the
 * earlier there for more rooms, and `wedding_projects.primary_hotel_id` follows in the same transaction. The
 * wedding is held first and everything is read after, so two people changing it follow one another. One with
 * a function in it, or rooms it holds for the guests, stays until those are moved, cancelled or given back.
 */
@Injectable()
export class WeddingHotelsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly places: WeddingPlacesService,
    private readonly weddings: WeddingProjectsRepository,
    private readonly hotels: WeddingHotelsRepository,
    private readonly catalogue: SavedHotelLinks,
    private readonly changes: LargeChanges,
    private readonly audit: AuditService,
  ) {}

  async add(
    principal: Principal,
    access: Access,
    projectId: string,
    { hotelId, role: hotelRole, notes }: WeddingHotelAddRequest,
  ): Promise<WeddingPlaces> {
    await this.records.requireOpen(principal, access, projectId);
    const hotel = await this.catalogue.findHotel(hotelId);
    if (!hotel) throw errors.validation([{ path: "hotelId", message: "Choose a hotel" }]);
    return this.change(principal, projectId, async (change) => {
      const { actorId, tx } = change;
      const there = await this.hotels.find(projectId, { hotelId }, tx);
      if (there) throw errors.conflict(`${there.hotel.name} is on this wedding already`);
      if (hotelRole === "primary") await this.takeMain(change, hotel);
      const id = await this.hotels.put({ projectId, hotelId, hotelRole, notes, actorId }, tx);
      const after = { hotelId, hotelRole, ...(notes === null ? {} : { notes }) };
      await this.record(change, { action: "create", id, after });
    });
  }

  async update(
    principal: Principal,
    access: Access,
    projectId: string,
    id: string,
    { role: hotelRole, notes }: WeddingHotelUpdateRequest,
  ): Promise<WeddingPlaces> {
    await this.records.requireOpen(principal, access, projectId);
    return this.change(principal, projectId, async (change) => {
      const row = await this.require(change, id);
      const after = {
        ...(hotelRole === undefined || hotelRole === row.hotelRole ? {} : { hotelRole }),
        ...(notes === undefined || notes === row.notes ? {} : { notes }),
      };
      if (Object.keys(after).length === 0) return;
      if (after.hotelRole === "primary") {
        const hotel = await this.catalogue.findHotel(row.hotel.id);
        if (!hotel) throw errors.conflict("This hotel is no longer in the catalogue");
        await this.takeMain(change, hotel);
      } else if (after.hotelRole && isMain(row)) {
        await this.point(change, { primaryHotelId: null });
        await this.noteMain(change, null);
      }
      await this.hotels.update(id, after, change.actorId, change.tx);
      const before = {
        ...("hotelRole" in after ? { hotelRole: row.hotelRole } : {}),
        ...("notes" in after ? { notes: row.notes } : {}),
      };
      await this.record(change, { action: "update", id, before, after });
    });
  }

  async remove(
    principal: Principal,
    access: Access,
    projectId: string,
    id: string,
  ): Promise<WeddingPlaces> {
    await this.records.requireOpen(principal, access, projectId);
    return this.change(principal, projectId, async (change) => {
      const row = await this.require(change, id);
      const held = await functionsHeldAt(change.tx, projectId, { hotelId: row.hotel.id });
      if (held.length > 0) throw errors.conflict(stillHeldAt(row.hotel.name, held));
      const onBoard = await roomsOnBoardAt(change.tx, projectId, row.hotel.id);
      if (onBoard > 0) throw errors.conflict(roomsStillOnBoard(row.hotel.name, onBoard));
      const rooms = await roomsHeldAt(change.tx, projectId, row.hotel.id);
      if (rooms > 0) throw errors.conflict(roomsStillHeldAt(row.hotel.name, rooms));
      if (isMain(row)) {
        await this.point(change, { primaryHotelId: null });
        await this.noteMain(change, null);
      }
      await this.hotels.update(id, { deletedAt: new Date() }, change.actorId, change.tx);
      await this.record(change, { action: "delete", id, before: placeOf(row) });
    });
  }

  private async change(
    principal: Principal,
    projectId: string,
    write: (change: Change) => Promise<void>,
  ): Promise<WeddingPlaces> {
    const actorId = staffId(principal);
    await this.prisma.$transaction(async (tx) => {
      const wedding = await this.records.hold(projectId, tx);
      await write({ projectId, actorId, wedding, tx });
    });
    await this.changes.announce(projectId);
    return this.places.view(principal, projectId);
  }

  private async require({ projectId, tx }: Change, id: string): Promise<WeddingHotelRow> {
    const row = await this.hotels.find(projectId, { id }, tx);
    if (!row) throw errors.notFound();
    return row;
  }

  /** Makes room for a new main hotel; it says where the wedding is too, while nobody has. */
  private async takeMain(
    change: Change,
    hotel: { readonly id: string; readonly name: string; readonly destinationId: string },
  ): Promise<void> {
    const { destinationId } = hotel;
    await this.point(change, {
      primaryHotelId: hotel.id,
      ...(change.wedding.destinationId === null ? { destinationId } : {}),
    });
    await this.noteMain(change, { id: hotel.id, name: hotel.name });
    const { projectId, actorId, tx } = change;
    for (const row of await this.hotels.demoteMain(projectId, actorId, tx)) {
      await this.record(change, {
        action: "update",
        id: row.id,
        before: { hotelRole: "primary" },
        after: { hotelRole: row.hotelRole },
      });
    }
  }

  /** Another main hotel is a large change (R18): what was arranged for the first is looked at again. */
  private async noteMain(
    { projectId, actorId, wedding, tx }: Change,
    after: { readonly id: string; readonly name: string } | null,
  ): Promise<void> {
    const { primaryHotelId: hotelId } = wedding;
    const main = hotelId === null ? null : await this.hotels.find(projectId, { hotelId }, tx);
    const before = main && { id: main.hotel.id, name: main.hotel.name };
    const facts = { kind: "main_hotel", before, after } as const;
    await this.changes.notePlace({ projectId, facts, changedByUserId: actorId }, tx);
  }

  /** The wedding's own word on its main hotel and its place, kept in step with the list. */
  private async point(
    { projectId, actorId, wedding, tx }: Change,
    after: { readonly primaryHotelId: string | null; readonly destinationId?: string },
  ): Promise<void> {
    await this.weddings.update(projectId, after, actorId, tx);
    const { primaryHotelId, destinationId } = wedding;
    const before = {
      primaryHotelId,
      ...(after.destinationId === undefined ? {} : { destinationId }),
    };
    await this.audit.record(
      {
        action: "update",
        entityType: "wedding_project",
        entityId: projectId,
        projectId,
        before,
        after,
      },
      tx,
    );
  }

  private async record(
    { projectId, tx }: Change,
    { id: entityId, ...event }: AuditedHotel,
  ): Promise<void> {
    await this.audit.record({ entityType: "project_hotel", entityId, projectId, ...event }, tx);
  }
}
