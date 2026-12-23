import { Injectable } from "@nestjs/common";
import {
  errors,
  type VendorCounts,
  type VendorCountsQuery,
  type VendorCreateRequest,
  type VendorListQuery,
  type VendorPage,
  type VendorProfile,
  type VendorRemovedResponse,
  type VendorUpdateRequest,
} from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { Prisma } from "../../generated/prisma/client.js";
import { AuditService, type AuditInput } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { MediaService } from "../media/media.service.js";
import { VendorOptionsRepository } from "./options/vendor-options.repository.js";
import { vendorAudienceOf } from "./vendor-audience.js";
import { VendorAvailabilityReads } from "./vendor-availability-reads.service.js";
import { VendorCategoriesService } from "./vendor-categories.service.js";
import { besides, isWorkedWith, storedProfile, vendorChange } from "./vendor-changes.js";
import {
  VendorsRepository,
  type VendorFilters,
  type VendorProfileRow,
} from "./vendors.repository.js";
import { toVendorListItem, toVendorProfile } from "./vendors.view.js";

const NAME_TAKEN = "There is a vendor with this name in this city already";
const ON_A_WEDDING =
  "This vendor was put on a wedding, so it stays on the list. Mark it “Not now” to stop using it.";

/**
 * AMPM's vendors (TW-60, TW-61, D-328): the list, and each one's profile. A vendor is one of its name in its city.
 * The day it first becomes active or preferred is the day AMPM took it on, which the system writes down once.
 * Contacts, rating and notes, bank details and availability are other services, each behind a permission of its own.
 */
@Injectable()
export class VendorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vendors: VendorsRepository,
    private readonly categories: VendorCategoriesService,
    private readonly options: VendorOptionsRepository,
    private readonly availability: VendorAvailabilityReads,
    private readonly media: MediaService,
    private readonly audit: AuditService,
  ) {}

  async list(
    principal: Principal,
    { cursor, limit, ...filters }: VendorListQuery,
  ): Promise<VendorPage> {
    const audience = vendorAudienceOf(principal);
    const days = this.daysAsked(audience.availability, filters);
    const { rows, nextCursor } = await this.vendors.list(filters, limit, cursor);
    const ids = rows.map(({ id }) => id);
    const [covers, answers] = await Promise.all([
      this.media.clientCovers("vendor", ids, "client"),
      days ? this.availability.over(ids, days) : null,
    ]);
    const items = rows.map((row) => {
      const answer = answers ? (answers.get(row.id) ?? null) : undefined;
      return toVendorListItem(row, audience, covers.get(row.id) ?? null, answer);
    });
    return { items, nextCursor };
  }

  async counts(principal: Principal, filters: VendorCountsQuery): Promise<VendorCounts> {
    this.daysAsked(vendorAudienceOf(principal).availability, filters);
    const { first, also } = await this.vendors.counts(filters);
    const byCategory = new Map<string, number>();
    for (const { categoryId, count } of [...first, ...also]) {
      byCategory.set(categoryId, (byCategory.get(categoryId) ?? 0) + count);
    }
    return {
      // Everybody does one thing first, so these add up to all of them.
      total: first.reduce((sum, { count }) => sum + count, 0),
      categories: [...byCategory].map(([categoryId, count]) => ({ categoryId, count })),
    };
  }

  async get(id: string): Promise<VendorProfile> {
    const row = await this.vendors.find(id);
    if (!row) throw errors.notFound();
    return toVendorProfile(row);
  }

  create(principal: Principal, request: VendorCreateRequest): Promise<VendorProfile> {
    const actorId = staffId(principal);
    const { otherCategoryIds, ...vendor } = request;
    const also = besides(vendor.primaryCategoryId, otherCategoryIds);
    return this.write(async (tx) => {
      await this.categories.requireInUse({ ...vendor, otherCategoryIds: also }, null, tx);
      if (await this.vendors.isNameTaken(vendor, null, tx)) throw errors.conflict(NAME_TAKEN);
      const onboardedAt = isWorkedWith(vendor.status) ? new Date() : null;
      const row = await this.vendors.create({ ...vendor, onboardedAt }, also, actorId, tx);
      const after = { ...vendor, otherCategoryIds: also };
      await this.record({ action: "create", entityId: row.id, after }, tx);
      return row;
    });
  }

  update(principal: Principal, id: string, request: VendorUpdateRequest): Promise<VendorProfile> {
    const actorId = staffId(principal);
    return this.write(async (tx) => {
      const row = await this.held(id, tx);
      const change = vendorChange(row, request, new Date());
      if (!change) return row;
      const { next, patch, otherCategoryIds, images } = change;
      await this.categories.requireInUse(next, storedProfile(row), tx);
      const isRenamed = next.name !== row.name || next.baseCity !== row.baseCity;
      if (isRenamed && (await this.vendors.isNameTaken(next, id, tx))) {
        throw errors.conflict(NAME_TAKEN);
      }
      const updated = await this.vendors.update(id, patch, otherCategoryIds, actorId, tx);
      await this.record({ action: "update", entityId: id, ...images }, tx);
      return updated;
    });
  }

  /**
   * Takes a vendor off the list. Nothing is lost: the row stays, with who took it off. One that was put on a wedding
   * stays on it, and on the list.
   */
  remove(principal: Principal, id: string): Promise<VendorRemovedResponse> {
    return this.prisma.$transaction(async (tx) => {
      const { name, baseCity } = await this.held(id, tx);
      if (await this.options.isUsed(id, tx)) throw errors.conflict(ON_A_WEDDING);
      await this.vendors.softDelete(id, staffId(principal), tx);
      const images = { before: { name, baseCity }, after: { deleted: true } };
      await this.record({ action: "delete", entityId: id, ...images }, tx);
      return { id };
    });
  }

  /** The days a list is asked about; refused to somebody who may not read when vendors are free. */
  private daysAsked(mayRead: boolean, { from, to }: VendorFilters) {
    if (from === undefined || to === undefined) return null;
    if (!mayRead) throw errors.forbidden("You cannot see when vendors are free");
    return { from, to };
  }

  /** The vendor, held still until the transaction ends, so two changes of one follow each other. */
  private async held(id: string, tx: Prisma.TransactionClient): Promise<VendorProfileRow> {
    const row = (await this.vendors.lock(id, tx)) ? await this.vendors.find(id, tx) : null;
    if (!row) throw errors.notFound();
    return row;
  }

  /** One transaction. Two people adding the same vendor at once is the same refusal as one after the other. */
  private async write(
    change: (tx: Prisma.TransactionClient) => Promise<VendorProfileRow>,
  ): Promise<VendorProfile> {
    try {
      return toVendorProfile(await this.prisma.$transaction(change));
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw errors.conflict(NAME_TAKEN);
      }
      throw error;
    }
  }

  private async record(
    event: Omit<AuditInput, "entityType">,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await this.audit.record({ entityType: "vendor", ...event }, tx);
  }
}
