import { Injectable } from "@nestjs/common";
import {
  errors,
  timesFault,
  type FunctionOptions,
  type WeddingFunction,
  type WeddingFunctionCreateRequest,
  type WeddingFunctionList,
  type WeddingFunctionUpdateRequest,
} from "@ampm/core";

import { changesOf, isChanged, type Changes } from "../../common/changes.js";
import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { AuditService, type AuditInput } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { SavedHotelLinks } from "../hotels/saved-hotel-links.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { FunctionChecks, type HeldWedding } from "./function-checks.service.js";
import { FunctionMoves } from "./function-moves.service.js";
import { FunctionTypesRepository } from "./function-types.repository.js";
import {
  WeddingFunctionsRepository,
  type WeddingFunctionRow,
} from "./wedding-functions.repository.js";
import { asSent, toData, toPatch, toWeddingFunction } from "./wedding-functions.view.js";

/** Why a function that is cancelled takes no change: its record is kept as it stood (AC-07.4). */
export const FUNCTION_CANCELLED = "This function is cancelled";

/** A venue is chosen whole: naming its kind clears the place of any other kind. */
function withWholeVenue(request: WeddingFunctionUpdateRequest): WeddingFunctionUpdateRequest {
  if (request.venueKind === undefined) return request;
  const { hotelVenueId = null, externalVenueId = null } = request;
  return { ...request, hotelVenueId, externalVenueId };
}

/**
 * A wedding's functions as its team keeps them (TW-34, TW-35). Every write holds the wedding first and reads
 * after, so a function never lands in a hotel being taken off, or on a day being given up. A cancelled one
 * keeps its record and takes no more changes; only one added by mistake, still planned, is taken off.
 */
@Injectable()
export class WeddingFunctionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly functions: WeddingFunctionsRepository,
    private readonly types: FunctionTypesRepository,
    private readonly hotels: SavedHotelLinks,
    private readonly checks: FunctionChecks,
    private readonly moves: FunctionMoves,
    private readonly audit: AuditService,
  ) {}

  async list(
    principal: Principal,
    access: Access,
    projectId: string,
  ): Promise<WeddingFunctionList> {
    await this.records.require(principal, access, projectId);
    return { items: (await this.functions.list(projectId)).map(toWeddingFunction) };
  }

  /** What the function form offers for this wedding: kinds in use, and every place it could be held. */
  async options(principal: Principal, access: Access, projectId: string): Promise<FunctionOptions> {
    await this.records.require(principal, access, projectId);
    const [types, hotels, venues] = await Promise.all([
      this.types.inUse(),
      this.records.hotelsOf(projectId),
      this.records.venuesOf(projectId),
    ]);
    const inHotels = await this.hotels.venuesOf(hotels.map(({ id }) => id));
    return {
      types: types.map(({ id, typeKey: key, name }) => ({ id, key, name })),
      hotels: hotels.map((hotel) => ({
        ...hotel,
        venues: inHotels
          .filter(({ hotelId }) => hotelId === hotel.id)
          .map(({ id, name, capacity }) => ({ id, name, capacity })),
      })),
      venues,
    };
  }

  async get(
    principal: Principal,
    access: Access,
    projectId: string,
    id: string,
  ): Promise<WeddingFunction> {
    await this.records.require(principal, access, projectId);
    const row = await this.functions.find(projectId, id);
    if (!row) throw errors.notFound();
    return toWeddingFunction(row);
  }

  async create(
    principal: Principal,
    access: Access,
    projectId: string,
    request: WeddingFunctionCreateRequest,
  ): Promise<WeddingFunction> {
    await this.records.requireOpen(principal, access, projectId);
    return this.write(projectId, async (held) => {
      await this.checks.assert(held, request);
      const row = await this.functions.create(
        projectId,
        toData(request),
        staffId(principal),
        held.tx,
      );
      await this.record(held, { action: "create", entityId: row.id, after: request });
      return row;
    });
  }

  async update(
    principal: Principal,
    access: Access,
    projectId: string,
    id: string,
    request: WeddingFunctionUpdateRequest,
  ): Promise<WeddingFunction> {
    await this.records.requireOpen(principal, access, projectId);
    const actorId = staffId(principal);
    const changed = await this.write(projectId, async (held) => {
      const row = await this.requireStanding(held, id);
      const sent = asSent(row);
      const changes: Changes<WeddingFunctionUpdateRequest> = changesOf(
        sent,
        withWholeVenue(request),
      );
      if (!isChanged(changes)) return row;
      const { startTime, endTime } = { ...sent, ...changes.after };
      const fault = timesFault(startTime, endTime);
      if (fault) throw errors.validation([fault]);
      await this.checks.assert(held, changes.after);
      const after = await this.functions.update(id, toPatch(changes.after), actorId, held.tx);
      await this.record(held, { action: "update", entityId: id, ...changes });
      await this.moves.note({ projectId, before: row, after, actorId }, held.tx);
      return after;
    });
    await this.moves.announce(projectId);
    return changed;
  }

  /** Takes off a function added by mistake. One that was confirmed is cancelled instead, and kept. */
  async remove(
    principal: Principal,
    access: Access,
    projectId: string,
    id: string,
  ): Promise<WeddingFunctionList> {
    await this.records.requireOpen(principal, access, projectId);
    await this.write(projectId, async (held) => {
      const { status, name } = await this.requireStanding(held, id);
      if (status !== "planned") {
        throw errors.conflict(
          "This function is confirmed. Cancel it instead, and its record is kept.",
        );
      }
      const deletedAt = new Date();
      const row = await this.functions.update(id, { deletedAt }, staffId(principal), held.tx);
      await this.record(held, { action: "delete", entityId: id, before: { name } });
      return row;
    });
    return this.list(principal, access, projectId);
  }

  /** A function of the wedding that still takes changes: there (404), and not cancelled (409). */
  async requireStanding(
    { projectId, tx }: Pick<HeldWedding, "projectId" | "tx">,
    id: string,
  ): Promise<WeddingFunctionRow> {
    const row = await this.functions.find(projectId, id, tx);
    if (!row) throw errors.notFound();
    if (row.status === "cancelled") throw errors.conflict(FUNCTION_CANCELLED);
    return row;
  }

  private async write(
    projectId: string,
    change: (held: HeldWedding) => Promise<WeddingFunctionRow>,
  ): Promise<WeddingFunction> {
    const row = await this.prisma.$transaction(async (tx) => {
      const wedding = await this.records.hold(projectId, tx);
      return change({ projectId, wedding, tx });
    });
    return toWeddingFunction(row);
  }

  private async record(
    { projectId, tx }: HeldWedding,
    event: Omit<AuditInput, "entityType" | "projectId">,
  ): Promise<void> {
    await this.audit.record({ entityType: "function", projectId, ...event }, tx);
  }
}
