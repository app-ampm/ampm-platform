import { Injectable } from "@nestjs/common";
import type { VendorListQuery } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { storedDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";

const CATEGORY = { select: { id: true, name: true } } as const;

const SUMMARY_SELECT = {
  id: true,
  name: true,
  status: true,
  primaryCategory: CATEGORY,
  otherCategories: {
    orderBy: [{ category: { sortOrder: "asc" } }, { category: { name: "asc" } }],
    select: { category: CATEGORY },
  },
  baseCity: true,
  serviceArea: true,
} as const satisfies Prisma.VendorSelect;

/** The rating is here for its readers alone: `toVendorListItem` leaves it out for everybody else. */
const LIST_SELECT = { ...SUMMARY_SELECT, internalRating: true } as const;

/** The profile and no more: a contact, a rating, a note or a bank paper is never read with it. */
const PROFILE_SELECT = {
  ...SUMMARY_SELECT,
  descriptionClient: true,
  website: true,
  instagramHandle: true,
  gstin: true,
  onboardedAt: true,
  updatedAt: true,
} as const satisfies Prisma.VendorSelect;

export type VendorSummaryRow = Prisma.VendorGetPayload<{ select: typeof SUMMARY_SELECT }>;
export type VendorListRow = Prisma.VendorGetPayload<{ select: typeof LIST_SELECT }>;
export type VendorProfileRow = Prisma.VendorGetPayload<{ select: typeof PROFILE_SELECT }>;

/** The columns of a vendor's profile that a request sets as they are. */
export type VendorPatch = Pick<
  Prisma.VendorUncheckedUpdateInput,
  | "name"
  | "status"
  | "primaryCategoryId"
  | "descriptionClient"
  | "website"
  | "instagramHandle"
  | "baseCity"
  | "serviceArea"
  | "gstin"
  | "onboardedAt"
>;
export type VendorWrite = Omit<
  Prisma.VendorUncheckedCreateInput,
  "id" | "createdAt" | "updatedAt" | "createdBy" | "updatedBy" | "deletedAt" | "otherCategories"
>;

export type VendorFilters = Omit<VendorListQuery, "cursor" | "limit">;

/** AMPM's own: never one that was taken off, nor an invented one of the demo's sample wedding (D-333). */
const OURS = { deletedAt: null, isDemo: false } as const;

/** Booked or away on any day of the range. */
const takenOver = (from: string, to: string): Prisma.VendorAvailabilityWhereInput => ({
  deletedAt: null,
  status: { in: ["booked", "unavailable"] },
  dateFrom: { lte: storedDay(to) },
  dateTo: { gte: storedDay(from) },
});

function matching(filters: VendorFilters): Prisma.VendorWhereInput {
  const { search, status, categoryId, from, to, leaveOut } = filters;
  const and: Prisma.VendorWhereInput[] = [];
  if (search) {
    const like = { contains: search, mode: "insensitive" } as const;
    and.push({ OR: [{ name: like }, { baseCity: like }] });
  }
  if (categoryId) {
    and.push({
      OR: [{ primaryCategoryId: categoryId }, { otherCategories: { some: { categoryId } } }],
    });
  }
  if (leaveOut && from && to) and.push({ availability: { none: takenOver(from, to) } });
  return { ...OURS, ...(status ? { status } : {}), AND: and };
}

/** AMPM's vendors (`vendors`, `vendor_category_links`). They belong to no wedding, so no scope narrows them. */
@Injectable()
export class VendorsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** By name; `nextCursor` is the last vendor of a page that has more after it. */
  async list(
    filters: VendorFilters,
    limit: number,
    cursor: string | undefined,
  ): Promise<{ rows: VendorListRow[]; nextCursor: string | null }> {
    const found = await this.prisma.vendor.findMany({
      where: matching(filters),
      orderBy: [{ name: "asc" }, { id: "asc" }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: LIST_SELECT,
    });
    const rows = found.slice(0, limit);
    return { rows, nextCursor: found.length > limit ? (rows.at(-1)?.id ?? null) : null };
  }

  /** How many vendors do each thing first, and how many do it as well. */
  async counts(filters: VendorFilters): Promise<{
    readonly first: { readonly categoryId: string; readonly count: number }[];
    readonly also: { readonly categoryId: string; readonly count: number }[];
  }> {
    const vendor = matching(filters);
    const [first, also] = await Promise.all([
      this.prisma.vendor.groupBy({
        by: ["primaryCategoryId"],
        where: vendor,
        _count: { _all: true },
      }),
      this.prisma.vendorCategoryLink.groupBy({
        by: ["categoryId"],
        where: { vendor },
        _count: { _all: true },
      }),
    ]);
    return {
      first: first.map((row) => ({ categoryId: row.primaryCategoryId, count: row._count._all })),
      also: also.map((row) => ({ categoryId: row.categoryId, count: row._count._all })),
    };
  }

  find(
    id: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<VendorProfileRow | null> {
    return client.vendor.findFirst({ where: { id, ...OURS }, select: PROFILE_SELECT });
  }

  /** Each of these by name, with where AMPM stands with it and everything it does. */
  async doing(
    ids: readonly string[],
    tx: Prisma.TransactionClient,
  ): Promise<
    (Pick<VendorSummaryRow, "id" | "name" | "status"> & { readonly categoryIds: string[] })[]
  > {
    const rows = await tx.vendor.findMany({
      where: { id: { in: [...ids] }, ...OURS },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: SUMMARY_SELECT,
    });
    return rows.map(({ id, name, status, primaryCategory, otherCategories }) => ({
      id,
      name,
      status,
      categoryIds: [primaryCategory.id, ...otherCategories.map(({ category }) => category.id)],
    }));
  }

  /** Whether there is such a vendor. */
  async exists(id: string): Promise<boolean> {
    return (await this.prisma.vendor.count({ where: { id, ...OURS } })) > 0;
  }

  /** Holds a vendor still until the transaction ends, so two changes of one follow each other. */
  async lock(id: string, tx: Prisma.TransactionClient): Promise<boolean> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM vendors WHERE id = ${id}::uuid AND deleted_at IS NULL AND NOT is_demo FOR UPDATE`;
    return rows.length > 0;
  }

  /** Whether another vendor has this name in this city, whatever its capitals. */
  async isNameTaken(
    { name, baseCity }: { readonly name: string; readonly baseCity: string | null },
    except: string | null,
    tx: Prisma.TransactionClient,
  ): Promise<boolean> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM vendors
      WHERE deleted_at IS NULL AND NOT is_demo AND lower(name) = lower(${name})
        AND lower(coalesce(base_city, '')) = lower(${baseCity ?? ""})`;
    return rows.some(({ id }) => id !== except);
  }

  async create(
    vendor: VendorWrite,
    otherCategoryIds: readonly string[],
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<VendorProfileRow> {
    const links = otherCategoryIds.map((categoryId) => ({ categoryId, createdBy: actorId }));
    return tx.vendor.create({
      data: { ...vendor, createdBy: actorId, otherCategories: { create: links } },
      select: PROFILE_SELECT,
    });
  }

  /** Writes a change; `otherCategoryIds`, when given, is all of what they do besides. */
  async update(
    id: string,
    patch: VendorPatch,
    otherCategoryIds: readonly string[] | null,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<VendorProfileRow> {
    if (otherCategoryIds !== null) {
      const kept = [...otherCategoryIds];
      await tx.vendorCategoryLink.deleteMany({
        where: { vendorId: id, categoryId: { notIn: kept } },
      });
      await tx.vendorCategoryLink.createMany({
        data: kept.map((categoryId) => ({ vendorId: id, categoryId, createdBy: actorId })),
        skipDuplicates: true,
      });
    }
    return tx.vendor.update({
      where: { id },
      data: { ...patch, updatedBy: actorId },
      select: PROFILE_SELECT,
    });
  }

  async softDelete(id: string, actorId: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.vendor.update({
      where: { id },
      data: { deletedAt: new Date(), updatedBy: actorId },
      select: { id: true },
    });
  }
}
