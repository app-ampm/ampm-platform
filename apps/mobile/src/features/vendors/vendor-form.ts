import {
  vendorCreateRequest,
  type ErrorDetail,
  type VendorCategoryView,
  type VendorCreateRequest,
  type VendorProfile,
  type VendorStatus,
  type VendorUpdateRequest,
} from "@ampm/core";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";

import { faultsOf } from "@/lib/faults-of";

/*
 * What the form for a vendor holds, checks and sends (TW-61, D-329): the profile every reader has. Who to ring, the
 * rating and the bank paper are written on the vendor's own page, each by whoever may. No fetching, no rendering.
 */

export interface VendorDraft {
  readonly name: string;
  readonly status: VendorStatus;
  readonly primaryCategoryId: string | null;
  readonly otherCategoryIds: readonly string[];
  readonly baseCity: string;
  readonly serviceArea: string;
  readonly descriptionClient: string;
  readonly website: string;
  readonly instagramHandle: string;
  readonly gstin: string;
}

/** The fields that can be wrong, in the order the page shows them, with their labels. */
export const VENDOR_LABELS = {
  name: "Name",
  descriptionClient: "In a sentence or two",
  primaryCategoryId: "What they do",
  baseCity: "Based in",
  serviceArea: "Travels to",
  otherCategoryIds: "What else they do",
  status: "Where we stand",
  website: "Website",
  instagramHandle: "Instagram",
  gstin: "GST number",
} as const;
export type VendorField = keyof typeof VENDOR_LABELS;
export const VENDOR_FIELD_ORDER = Object.keys(VENDOR_LABELS) as readonly VendorField[];
export type VendorErrors = Readonly<Partial<Record<VendorField, string>>>;

const BLANK: VendorDraft = {
  name: "",
  status: "prospective",
  primaryCategoryId: null,
  otherCategoryIds: [],
  baseCity: "",
  serviceArea: "",
  descriptionClient: "",
  website: "",
  instagramHandle: "",
  gstin: "",
};

/** The form as it opens: blank, or a vendor as it is saved. */
export function draftFromVendor(vendor: VendorProfile | null): VendorDraft {
  if (!vendor) return BLANK;
  return {
    name: vendor.name,
    status: vendor.status,
    primaryCategoryId: vendor.primaryCategory.id,
    otherCategoryIds: vendor.otherCategories.map(({ id }) => id),
    baseCity: vendor.baseCity ?? "",
    serviceArea: vendor.serviceArea ?? "",
    descriptionClient: vendor.descriptionClient ?? "",
    website: vendor.website ?? "",
    instagramHandle: vendor.instagramHandle ?? "",
    gstin: vendor.gstin ?? "",
  };
}

export const isDraftChanged = (draft: VendorDraft, opened: VendorDraft): boolean =>
  JSON.stringify(draft) !== JSON.stringify(opened);

/** What they do first is not also something else they do. */
export function withPrimary(draft: VendorDraft, primaryCategoryId: string): Partial<VendorDraft> {
  const otherCategoryIds = draft.otherCategoryIds.filter((id) => id !== primaryCategoryId);
  return { primaryCategoryId, otherCategoryIds };
}

/** Another thing they do, added or taken back. */
export function withOther(draft: VendorDraft, categoryId: string): Partial<VendorDraft> {
  const { otherCategoryIds: others } = draft;
  return {
    otherCategoryIds: others.includes(categoryId)
      ? others.filter((id) => id !== categoryId)
      : [...others, categoryId],
  };
}

/**
 * What the form offers: the categories in use, and a retired one a vendor had already.
 *
 * @example
 * offeredCategories(categories, draftFromVendor(vendor));
 */
export function offeredCategories(
  categories: readonly VendorCategoryView[],
  opened: VendorDraft,
): readonly VendorCategoryView[] {
  const had = [opened.primaryCategoryId, ...opened.otherCategoryIds];
  return categories.filter(({ id, isActive }) => isActive || had.includes(id));
}

const requestFrom = (draft: VendorDraft) => ({
  name: withoutNul(draft.name).trim(),
  status: draft.status,
  primaryCategoryId: draft.primaryCategoryId,
  otherCategoryIds: [...draft.otherCategoryIds],
  baseCity: textOrNull(withoutNul(draft.baseCity)),
  serviceArea: textOrNull(withoutNul(draft.serviceArea)),
  descriptionClient: textOrNull(withoutNul(draft.descriptionClient)),
  website: textOrNull(withoutNul(draft.website)),
  instagramHandle: textOrNull(withoutNul(draft.instagramHandle)),
  gstin: textOrNull(withoutNul(draft.gstin)),
});

/** The words for a field left empty, where the API's own would not help. */
const MISSING: VendorErrors = {
  name: "Give their name",
  primaryCategoryId: "Choose what they do first",
};

const placed = (faults: Readonly<Record<string, string | undefined>>): VendorErrors => {
  const found = VENDOR_FIELD_ORDER.map((field) => [field, faults[field]] as const);
  return Object.fromEntries(found.filter(([, fault]) => fault !== undefined));
};

/** What would be wrong with sending the draft, each fault under its field; empty when it can go. */
export function checkVendor(draft: VendorDraft): VendorErrors {
  const request = requestFrom(draft);
  const checked = vendorCreateRequest.safeParse(request);
  if (checked.success) return {};
  const faults = placed(faultsOf(checked.error.issues));
  return {
    ...faults,
    ...(request.name === "" ? { name: MISSING.name } : {}),
    ...(request.primaryCategoryId === null ? { primaryCategoryId: MISSING.primaryCategoryId } : {}),
  };
}

/** The server's refusals, each under the field its path begins with. */
export function placeRefusals(details: readonly ErrorDetail[]): VendorErrors {
  return placed(
    faultsOf(details.map(({ path = "", message }) => ({ path: path.split("."), message }))),
  );
}

/** What a new vendor sends, or null while the draft would be refused. */
export function vendorBody(draft: VendorDraft): VendorCreateRequest | null {
  const checked = vendorCreateRequest.safeParse(requestFrom(draft));
  return checked.success ? checked.data : null;
}

/** The changed part of a vendor; empty when nothing changed. */
export function vendorChanges(draft: VendorDraft, opened: VendorDraft): VendorUpdateRequest {
  const next = vendorBody(draft);
  const before = vendorBody(opened);
  // A saved vendor always passes the checks; were one not to, everything is sent rather than nothing.
  return next ? (before ? changedEntries(next, before) : next) : {};
}
