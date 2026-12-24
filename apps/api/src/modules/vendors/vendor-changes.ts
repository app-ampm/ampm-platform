import type { VendorStatus, VendorUpdateRequest } from "@ampm/core";

import { changesOf, isChanged, type Changes } from "../../common/changes.js";
import type { VendorPatch, VendorProfileRow } from "./vendors.repository.js";

/** A vendor's profile as a request sends it, every field there. */
export type StoredProfile = {
  readonly [Field in keyof VendorUpdateRequest]-?: Exclude<VendorUpdateRequest[Field], undefined>;
};

export function storedProfile(row: VendorProfileRow): StoredProfile {
  return {
    name: row.name,
    status: row.status,
    primaryCategoryId: row.primaryCategory.id,
    otherCategoryIds: row.otherCategories.map(({ category }) => category.id),
    descriptionClient: row.descriptionClient,
    website: row.website,
    instagramHandle: row.instagramHandle,
    baseCity: row.baseCity,
    serviceArea: row.serviceArea,
    gstin: row.gstin,
  };
}

/** AMPM works with them, or goes to them first. */
export const isWorkedWith = (status: VendorStatus): boolean =>
  status === "active" || status === "preferred";

/** What a vendor does besides, each once, and never what it does first. */
export const besides = (first: string, ids: readonly string[]): string[] =>
  [...new Set(ids)].filter((id) => id !== first);

const sameIds = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((id) => b.includes(id));

/** What a request changes of a vendor: the profile it leaves, what to write, and the audit's two images. */
export interface VendorChange {
  readonly next: StoredProfile;
  readonly patch: VendorPatch;
  /** All of what it does besides, when that changes; null when it stays. */
  readonly otherCategoryIds: readonly string[] | null;
  readonly images: Changes<VendorUpdateRequest>;
}

/**
 * Null when the request changes nothing. A new first category leaves the others when it was one of them. The day
 * AMPM took the vendor on is set the first time it is worked with, and never moves after that.
 *
 * @example
 * vendorChange(row, { status: "active" }, new Date()); // { patch: { status: "active", onboardedAt }, … }
 */
export function vendorChange(
  row: VendorProfileRow,
  request: VendorUpdateRequest,
  now: Date,
): VendorChange | null {
  const stored = storedProfile(row);
  const { otherCategoryIds: asked, ...fields } = request;
  const { before, after } = changesOf<Omit<VendorUpdateRequest, "otherCategoryIds">>(
    stored,
    fields,
  );
  const first = request.primaryCategoryId ?? stored.primaryCategoryId;
  const also = besides(first, asked ?? stored.otherCategoryIds);
  const isAlsoNew = !sameIds(also, stored.otherCategoryIds);
  if (!isChanged({ before, after }) && !isAlsoNew) return null;
  const next = { ...stored, ...after, primaryCategoryId: first, otherCategoryIds: also };
  const isTakenOn = row.onboardedAt === null && isWorkedWith(request.status ?? stored.status);
  return {
    next,
    patch: { ...after, ...(isTakenOn ? { onboardedAt: now } : {}) },
    otherCategoryIds: isAlsoNew ? also : null,
    images: {
      before: { ...before, ...(isAlsoNew ? { otherCategoryIds: stored.otherCategoryIds } : {}) },
      after: { ...after, ...(isAlsoNew ? { otherCategoryIds: also } : {}) },
    },
  };
}
