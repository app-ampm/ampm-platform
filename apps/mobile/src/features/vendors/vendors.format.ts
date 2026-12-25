import {
  formatDay,
  formatShortDay,
  type VendorAvailabilityStatus,
  type VendorCounts,
  type VendorListItem,
  type VendorProfile,
  type VendorStatus,
  type VendorWorkSummary,
} from "@ampm/core";
import type { SceneName, StatusTone } from "@ampm/ui";
import type { Href } from "expo-router";

/*
 * The words of the vendor screens (TW-60, TW-61, D-329): where AMPM stands with a vendor, what it does and where,
 * and what it said of its days. No fetching.
 */

interface Words {
  readonly label: string;
  readonly tone: StatusTone;
}

const STATUS: Readonly<Record<VendorStatus, Words>> = {
  preferred: { label: "First choice", tone: "brand" },
  active: { label: "Working with us", tone: "success" },
  prospective: { label: "New to us", tone: "info" },
  inactive: { label: "Not now", tone: "neutral" },
  blacklisted: { label: "Do not use", tone: "danger" },
};

/** Where AMPM stands with a vendor, as its chip reads. */
export const vendorStatusWords = (status: VendorStatus): Words => STATUS[status];

/** The same as choices, the ones AMPM goes to first on top, each with what choosing it means. */
export const VENDOR_STATUS_OPTIONS: readonly {
  readonly value: VendorStatus;
  readonly label: string;
  readonly description: string;
}[] = [
  { value: "preferred", label: STATUS.preferred.label, description: "Asked before the others" },
  { value: "active", label: STATUS.active.label, description: "Can be put on a wedding" },
  {
    value: "prospective",
    label: STATUS.prospective.label,
    description: "AMPM has not worked with them yet",
  },
  {
    value: "inactive",
    label: STATUS.inactive.label,
    description: "Stays on the list, and goes on no new wedding",
  },
  {
    value: "blacklisted",
    label: STATUS.blacklisted.label,
    description: "AMPM never works with them again",
  },
];

const DAYS: Readonly<Record<VendorAvailabilityStatus, Words>> = {
  available: { label: "Free", tone: "success" },
  tentative: { label: "Held", tone: "warning" },
  booked: { label: "Booked", tone: "neutral" },
  unavailable: { label: "Away", tone: "neutral" },
};

/** What a vendor said of some days, as a chip reads. */
export const vendorDaysWords = (status: VendorAvailabilityStatus): Words => DAYS[status];

export const VENDOR_DAYS_OPTIONS: readonly {
  readonly value: VendorAvailabilityStatus;
  readonly label: string;
  readonly description: string;
}[] = [
  { value: "available", label: DAYS.available.label, description: "They can come" },
  {
    value: "tentative",
    label: DAYS.tentative.label,
    description: "Kept for somebody, and not booked yet",
  },
  { value: "booked", label: DAYS.booked.label, description: "Working somewhere on those days" },
  { value: "unavailable", label: DAYS.unavailable.label, description: "Not working those days" },
];

/** The list's answer about the days asked for: what they said, or that nobody has asked them. */
export function vendorDaysAnswer(vendor: VendorListItem): Words | null {
  if (!("availability" in vendor)) return null;
  const { availability } = vendor;
  if (availability === null) return { label: "Not asked", tone: "warning" };
  if (availability.isStale) return { label: "Ask again", tone: "warning" };
  return DAYS[availability.status];
}

type Doing = Pick<VendorListItem, "primaryCategory" | "otherCategories">;

/** "Photography, Videography": what they do first, then the rest. */
export const vendorWork = ({ primaryCategory, otherCategories }: Doing): string =>
  [primaryCategory, ...otherCategories].map(({ name }) => name).join(", ");

type Place = Pick<VendorProfile, "baseCity" | "serviceArea">;

/** Where they are, or where they travel when nobody has written down the city. */
export const vendorPlace = ({ baseCity, serviceArea }: Place): string | null =>
  baseCity ?? serviceArea;

/** The line under a vendor's name: "Photography, Videography. Udaipur." */
export const vendorLine = (vendor: Doing & Place): string =>
  [vendorWork(vendor), vendorPlace(vendor)]
    .filter((part): part is string => part !== null)
    .map((part) => `${part}.`)
    .join(" ");

/** "4 of 5", as a rating reads; a dash until somebody has rated them. */
export const ratingText = (rating: number | null): string =>
  rating === null ? "—" : `${rating} of 5`;

const PAPER: Readonly<Record<NonNullable<VendorWorkSummary["next"]>["contract"], Words>> = {
  none: { label: "None yet", tone: "warning" },
  unsigned: { label: "Not signed", tone: "warning" },
  signed: { label: "Signed", tone: "success" },
};
const IN_A_LINE: Readonly<Record<keyof typeof PAPER, string>> = {
  none: "no contract yet",
  unsigned: "contract not signed",
  signed: "contract signed",
};

/** Whether the contract for their next wedding is signed, as a chip reads; null with no wedding ahead. */
export const nextContractWords = ({ next }: VendorWorkSummary): Words | null =>
  next === null ? null : PAPER[next.contract];

/** The same in the team's new look, where red is for what somebody has to see to: a contract that is there, unsigned. */
export function nextContractMark({ next }: VendorWorkSummary): Words | null {
  if (next === null) return null;
  if (next.contract === "none") return { label: "No contract yet", tone: "neutral" };
  return next.contract === "unsigned" ? { ...PAPER.unsigned, tone: "danger" } : PAPER.signed;
}

/** What a next job's papers wait for: "Contract not signed, next job 12 Feb"; null once they are signed. */
export function papersWords(work: VendorWorkSummary): string | null {
  if (work.next === null || work.next.contract === "signed") return null;
  const contract = work.next.contract === "none" ? "No contract yet" : "Contract not signed";
  return `${contract}, next job ${formatShortDay(work.next.date, new Date())}`;
}

/** "Next 12 Feb": the day they next work for AMPM; null with no wedding ahead. */
export const nextJobWords = ({ next }: VendorWorkSummary, now: Date): string | null =>
  next === null ? null : formatShortDay(next.date, now);

/** "11 weddings with us"; "No wedding with us yet". */
export function weddingsWithUs({ weddings }: VendorWorkSummary): string {
  if (weddings === 0) return "No wedding with us yet";
  return weddings === 1 ? "1 wedding with us" : `${weddings} weddings with us`;
}

/** The same with the next job, on a phone's row and as a screen reader says it: "11 weddings with us, next 12 Feb". */
export function workLine(work: VendorWorkSummary, now: Date): string {
  const next = nextJobWords(work, now);
  const contract = work.next === null ? null : IN_A_LINE[work.next.contract];
  return [weddingsWithUs(work), next && `next ${next}`, contract].filter(Boolean).join(", ");
}

/** A row, as a screen reader says it. */
export function vendorRowSummary(vendor: VendorListItem, work?: VendorWorkSummary): string {
  const days = vendorDaysAnswer(vendor);
  const rating = "internalRating" in vendor ? vendor.internalRating : null;
  return [
    vendor.name,
    vendorWork(vendor),
    vendorPlace(vendor),
    rating === null ? null : `rated ${ratingText(rating)}`,
    days ? `on those days: ${days.label.toLowerCase()}` : null,
    work ? workLine(work, new Date()) : null,
    STATUS[vendor.status].label,
  ]
    .filter((part) => part !== null)
    .join(", ");
}

/** "No vendors", "1 vendor", "86 vendors". */
export function vendorCountWords(count: number): string {
  if (count === 0) return "No vendors";
  return count === 1 ? "1 vendor" : `${count} vendors`;
}

/** "86 vendors", over the list. */
export const vendorsTitle = (counts: VendorCounts | undefined): string =>
  counts ? vendorCountWords(counts.total) : "Vendors";

/** The drawing for what a vendor does, by a word in the category's name, until AMPM may show their own work. */
const SCENE_BY_WORK: readonly (readonly [RegExp, SceneName])[] = [
  [/photo|video|film/, "photo"],
  [/cater|food|kitchen|bar\b/, "thali"],
  [/sound|light|music|artist|band|dj|effect/, "sangeet"],
  [/henna|mehendi|mehndi/, "mehendi"],
  [/invit|print|gift/, "invite"],
  [/d[eé]cor|flower|floral|stage|tent|prop|mandap/, "wedding"],
  [/transport|car|cab|travel/, "hills"],
];

/**
 * The drawing that stands in for a vendor's own pictures.
 *
 * @example
 * vendorScene("Photography"); // "photo"
 */
export function vendorScene(category: string): SceneName {
  const name = category.toLowerCase();
  return SCENE_BY_WORK.find(([words]) => words.test(name))?.[1] ?? "haveli";
}

/** "Heard 12 Nov 2026, by Asha Verma". */
export const heardLine = (window: {
  readonly verifiedAt: string;
  readonly verifiedBy: { readonly name: string };
}): string => `Heard ${formatDay(window.verifiedAt)}, by ${window.verifiedBy.name}`;

/** The page of one vendor. */
export const vendorHref = (vendorId: string): Href => ({
  pathname: "/vendors/[vendorId]",
  params: { vendorId },
});

/** The page that changes one vendor's profile. */
export const vendorEditHref = (vendorId: string): Href => ({
  pathname: "/vendors/[vendorId]/edit",
  params: { vendorId },
});

/** The page of the pictures of one vendor's work. */
export const vendorPhotosHref = (vendorId: string): Href => ({
  pathname: "/vendors/[vendorId]/photos",
  params: { vendorId },
});

/** The page that shows one vendor as a family sees it. */
export const vendorPreviewHref = (vendorId: string): Href => ({
  pathname: "/vendors/[vendorId]/preview",
  params: { vendorId },
});

export const VENDORS_OFF = {
  icon: "lock",
  title: "Vendors aren’t open yet",
  description: "They open with the weddings.",
} as const;

/** One that does not exist, was taken off, or is not this person's to see: all read the same. */
export const VENDOR_NOT_FOUND = {
  title: "Vendor not found",
  description: "It may have been taken off the list.",
} as const;
