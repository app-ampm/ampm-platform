import { Injectable } from "@nestjs/common";
import {
  errors,
  HOTEL_AREA_PAIRS,
  HOTEL_CUISINE_OTHER,
  type DestinationCreateRequest,
  type DestinationList,
  type DestinationUpdateRequest,
  type DestinationView,
  type HotelCreateRequest,
  type HotelCuisineOptionsView,
  type HotelStaffDetail,
  type HotelStaffListQuery,
  type HotelStaffPage,
  type HotelUpdateRequest,
} from "@ampm/core";

import { AuditService } from "../../policy/audit.service.js";
import { type Principal, staffId } from "../../policy/principal.types.js";
import { ConfigService } from "../admin/config/config.service.js";
import { settleAreas } from "./hotel-areas.js";
import { hotelAudienceOf, requireNotesWrite } from "./hotel-audience.js";
import { changedRequestFields, type StoredHotelValues } from "./hotel-changes.js";
import { auditImageOf } from "./hotel-import.audit.js";
import { HotelDemoSetService } from "./hotel-demo-set.service.js";
import { HotelInfoRequestRevoker } from "./hotel-info-request-revoker.js";
import { slugify } from "./hotel-import.js";
import { HotelProfileChecker, NEW_HOTEL } from "./hotel-profile-check.js";
import { toStringList } from "./hotel-string-lists.js";
import { toHotelUpdatePatch, toHotelWriteData } from "./hotel-write.js";
import {
  HotelsAdminRepository,
  type DestinationRow,
  type DestinationUpdatePatch,
  type StaffHotelRow,
} from "./hotels-admin.repository.js";
import {
  toDestinationListItem,
  toDestinationView,
  toHotelStaffDetail,
  toHotelStaffListItem,
  toHotelStaffView,
} from "./hotels-admin.view.js";

/**
 * The staff hotel catalogue (feature 9.1). Reads are gated by the `hotels.*` read keys and writes by the
 * matching create/update/delete keys on the controller; this layer holds the rules — slug resolution and
 * uniqueness, the destination must exist, the internal rating and notes are written only on their own
 * key, a postal code fits its destination's country, a cuisine is one the configuration offers and the
 * total event space follows the units rule (D-178) — answers every hotel in the model of the caller's
 * audience (D-171), and records the update/delete
 * audit (create is audited by the interceptor through `@Audited`). Deleting a hotel revokes its live
 * information request (D-188 §3). The import is `HotelImportService`.
 */
@Injectable()
export class HotelsAdminService {
  constructor(
    private readonly repo: HotelsAdminRepository,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
    private readonly requests: HotelInfoRequestRevoker,
    private readonly profiles: HotelProfileChecker,
    private readonly demoSet: HotelDemoSetService,
  ) {}

  async list(query: HotelStaffListQuery, principal: Principal): Promise<HotelStaffPage> {
    const audience = hotelAudienceOf(principal);
    const { rows, nextCursor } = await this.repo.list(
      {
        destinationId: query.destinationId,
        status: query.status,
        q: query.q,
        freshness: query.freshness,
      },
      query.limit,
      query.cursor,
    );
    return { items: rows.map((row) => toHotelStaffListItem(row, audience)), nextCursor };
  }

  async getDetail(hotelId: string, principal: Principal): Promise<HotelStaffDetail> {
    const row = await this.repo.findDetail(hotelId);
    if (!row) throw errors.notFound("No such hotel");
    return toHotelStaffDetail(row, hotelAudienceOf(principal));
  }

  /** A create sets the internal rating or notes when it gives either a value (null is the default). */
  async create(request: HotelCreateRequest, principal: Principal): Promise<HotelStaffDetail> {
    requireNotesWrite(principal, request.internalRating != null || request.internalNotes != null);
    const destination = await this.requireDestination(request.destinationId);
    const checked = await this.profiles.check(request, async () => destination.country, NEW_HOTEL);
    const fields = settleAreas(checked, HOTEL_AREA_PAIRS, null);
    const slug = request.slug ?? slugify(request.name);
    if (await this.repo.slugExists(slug)) {
      throw errors.conflict(`Another hotel already has the web address "${slug}"`);
    }
    const data = toHotelWriteData(fields, request.destinationId, slug);
    // A hotel created into the demo must fit its limits (D-207), checked under the demo set's lock.
    const hotelId = await this.repo.transaction(async (tx) => {
      const before = data.demoVisible ? await this.demoSet.snapshot(tx) : null;
      const id = await this.repo.createHotel(data, staffId(principal), tx);
      if (before) await this.demoSet.assertGrowthFits(before, tx);
      return id;
    });
    return this.getDetail(hotelId, principal);
  }

  /**
   * An update sets the internal rating or notes when it names either, a null clearing it. Its audit event
   * keeps the hotel's name, status and demo and website flags before and after, and names the fields the
   * update changes (a field sent with the value it already has is no change), never their values, as the
   * import's event does; so the image holds no personal data and is recorded unmasked.
   */
  async update(
    hotelId: string,
    request: HotelUpdateRequest,
    principal: Principal,
  ): Promise<HotelStaffDetail> {
    const actorId = staffId(principal);
    const current = await this.require(hotelId);
    requireNotesWrite(
      principal,
      request.internalRating !== undefined || request.internalNotes !== undefined,
    );
    // The units rule (D-178): a filled sq ft stores its derived m², an m² alone clears a stored sq ft.
    const checked = settleAreas(
      await this.checkUpdate(request, current),
      HOTEL_AREA_PAIRS,
      current,
    );
    await this.repo.transaction(async (tx) => {
      const before = movesDemoSet(checked) ? await this.demoSet.snapshot(tx) : null;
      await this.repo.updateHotel(hotelId, toHotelUpdatePatch(checked), actorId, tx);
      if (before) await this.demoSet.assertGrowthFits(before, tx);
      await this.audit.record(
        {
          action: "update",
          entityType: "hotel",
          entityId: hotelId,
          before: auditImageOf(current),
          after: {
            name: checked.name ?? current.name,
            status: checked.status ?? current.status,
            demoVisible: checked.demoVisible ?? current.demoVisible,
            publicShowcase: checked.publicShowcase ?? current.publicShowcase,
            changedFields: changedRequestFields(checked, storedValuesOf(current)),
          },
          maskImages: false,
        },
        tx,
      );
    });
    return this.getDetail(hotelId, principal);
  }

  /**
   * A soft delete, which keeps the slug taken. The hotel's live information request is revoked in the
   * same transaction, as the System, so a deleted hotel never keeps one (D-188 §3).
   */
  async remove(hotelId: string, actorId: string): Promise<{ id: string }> {
    const current = await this.require(hotelId);
    await this.repo.transaction(async (tx) => {
      await this.requests.revokeForDeletedHotel(hotelId, tx);
      await this.repo.softDeleteHotel(hotelId, actorId, tx);
      await this.audit.record(
        {
          action: "delete",
          entityType: "hotel",
          entityId: hotelId,
          before: { status: current.status, deletedAt: null },
          after: { deleted: true },
          maskImages: false,
        },
        tx,
      );
    });
    return { id: hotelId };
  }

  /** The cuisine choices for the staff editor (configuration `hotel.cuisine_options`) and "Other". */
  async cuisineOptions(): Promise<HotelCuisineOptionsView> {
    const { options } = await this.config.get("hotel.cuisine_options");
    return { options, other: HOTEL_CUISINE_OTHER };
  }

  /** Every destination with the count of its hotels (TW-20): the whole reference set, name-ordered. */
  async listDestinations(): Promise<DestinationList> {
    const rows = await this.repo.listDestinations();
    return { items: rows.map(toDestinationListItem) };
  }

  async createDestination(
    request: DestinationCreateRequest,
    actorId: string,
  ): Promise<DestinationView> {
    const slug = request.slug ?? slugify(request.name);
    if (await this.repo.findDestinationBySlug(slug)) {
      throw errors.conflict(`Another destination already has the web address "${slug}"`);
    }
    const id = await this.repo.createDestination(
      {
        name: request.name,
        slug,
        region: request.region ?? null,
        state: request.state ?? null,
        country: request.country,
        description: request.description ?? null,
        bestSeason: request.bestSeason ?? null,
        gettingThere: request.gettingThere ?? null,
        status: request.status,
        publicVisible: request.publicVisible,
      },
      actorId,
    );
    const row = await this.repo.findDestinationById(id);
    if (!row) throw errors.notFound("No such destination");
    return toDestinationView(row);
  }

  async updateDestination(
    destinationId: string,
    request: DestinationUpdateRequest,
    actorId: string,
  ): Promise<DestinationView> {
    const current = await this.repo.findDestinationById(destinationId);
    if (!current) throw errors.notFound("No such destination");
    await this.repo.updateDestination(destinationId, toDestinationPatch(request), actorId);
    await this.audit.record({
      action: "update",
      entityType: "destination",
      entityId: destinationId,
      before: {
        name: current.name,
        status: current.status,
        publicVisible: current.publicVisible,
      },
      after: {
        name: request.name ?? current.name,
        status: request.status ?? current.status,
        publicVisible: request.publicVisible ?? current.publicVisible,
      },
      maskImages: false,
    });
    const row = await this.repo.findDestinationById(destinationId);
    if (!row) throw errors.notFound("No such destination");
    return toDestinationView(row);
  }

  private async require(hotelId: string): Promise<StaffHotelRow> {
    const row = await this.repo.findById(hotelId);
    if (!row) throw errors.notFound("No such hotel");
    return row;
  }

  /**
   * An update's fields once the profile rules pass, read against where the hotel will be: a destination
   * the request moves it to must exist, and a move without a new postal code checks the one it keeps.
   */
  private async checkUpdate(
    request: HotelUpdateRequest,
    current: StaffHotelRow,
  ): Promise<HotelUpdateRequest> {
    const moved =
      request.destinationId === undefined
        ? null
        : await this.requireDestination(request.destinationId);
    const country = async () =>
      (moved ?? (await this.repo.findDestinationById(current.destinationId)))?.country ?? null;
    const movesAway = moved !== null && moved.id !== current.destinationId;
    return this.profiles.check(request, country, {
      cuisines: toStringList(current.cuisines),
      keptPostalCode: movesAway ? current.postalCode : null,
    });
  }

  private async requireDestination(destinationId: string): Promise<DestinationRow> {
    const destination = await this.repo.findDestinationById(destinationId);
    if (!destination) {
      throw errors.validation([{ path: "destinationId", message: "Unknown destination" }]);
    }
    return destination;
  }
}

/** What the hotel stores, as the staff models read it, its internal rating and notes included. */
function storedValuesOf(row: StaffHotelRow): StoredHotelValues {
  return {
    ...toHotelStaffView(row),
    internalRating: row.internalRating,
    internalNotes: row.internalNotes,
  };
}

/** The destination fields a patch set (the slug is immutable, so it is never part of an update). */
function toDestinationPatch(request: DestinationUpdateRequest): DestinationUpdatePatch {
  const patch: DestinationUpdatePatch = {};
  if (request.name !== undefined) patch.name = request.name;
  if (request.region !== undefined) patch.region = request.region ?? null;
  if (request.state !== undefined) patch.state = request.state ?? null;
  if (request.country !== undefined) patch.country = request.country;
  if (request.description !== undefined) patch.description = request.description ?? null;
  if (request.bestSeason !== undefined) patch.bestSeason = request.bestSeason ?? null;
  if (request.gettingThere !== undefined) patch.gettingThere = request.gettingThere ?? null;
  if (request.status !== undefined) patch.status = request.status;
  if (request.publicVisible !== undefined) patch.publicVisible = request.publicVisible;
  return patch;
}

/** Whether an update may grow the demo set: it puts the hotel in the demo or moves it (D-207). */
function movesDemoSet(request: HotelUpdateRequest): boolean {
  return request.demoVisible === true || request.destinationId !== undefined;
}
