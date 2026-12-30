import type {
  MeResponse,
  VendorCategoryView,
  VendorClientView,
  VendorListItem,
  VendorMediaItem,
  VendorProfile,
} from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { weddingsApi, type WeddingsApi } from "../weddings/weddings.test-utils";

export {
  failure,
  ok,
  renderWithApi,
  TODAY,
  weddingsMe,
  written,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";

/*
 * Test helpers for the vendor screens (D-329): a photographer AMPM works with, a caterer it does not yet, and an API
 * that answers for them by path and keeps what was sent. Tests only; every name and number is made up.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-0000000f${suffix}`;

export const FRAMES_ID = id("0001");
export const COPPER_ID = id("0002");
export const NEW_VENDOR_ID = id("0003");
export const PHOTOGRAPHY_ID = id("0011");
export const FILM_ID = id("0012");
export const CATERING_ID = id("0013");
export const FIREWORKS_ID = id("0014");
export const DAYS_ID = id("0021");
export const OLD_DAYS_ID = id("0022");
export const PICTURE_ID = id("0031");
export const WAITING_ID = id("0032");

export const VENDORS = "/vendors-admin/vendors";
export const CATEGORIES = "/vendors-admin/categories";
export const FRAMES = `${VENDORS}/${FRAMES_ID}`;

const category = (
  categoryId: string,
  key: string,
  name: string,
  isActive = true,
): VendorCategoryView => ({ id: categoryId, key, name, sortOrder: 1, isActive });

/** Four kinds of work, the last retired. */
export const CATEGORY_LIST: readonly VendorCategoryView[] = [
  category(PHOTOGRAPHY_ID, "photography", "Photography"),
  category(FILM_ID, "videography", "Videography"),
  category(CATERING_ID, "catering", "Catering"),
  category(FIREWORKS_ID, "fireworks", "Fireworks", false),
];

const PHOTOGRAPHY = { id: PHOTOGRAPHY_ID, name: "Photography" };
const FILM = { id: FILM_ID, name: "Videography" };
const CATERING = { id: CATERING_ID, name: "Catering" };

const SUMMARY = {
  id: FRAMES_ID,
  name: "Monsoon Frames",
  status: "preferred",
  primaryCategory: PHOTOGRAPHY,
  otherCategories: [FILM],
  baseCity: "Udaipur",
  serviceArea: "Rajasthan",
} as const;

export const vendorFixture = (overrides: Partial<VendorProfile> = {}): VendorProfile => ({
  ...SUMMARY,
  otherCategories: [...SUMMARY.otherCategories],
  descriptionClient: "Quiet, natural photographs.",
  website: "https://monsoonframes.example/",
  instagramHandle: "monsoonframes",
  gstin: null,
  onboardedAt: "2026-10-02T06:30:00.000Z",
  updatedAt: "2026-11-01T06:30:00.000Z",
  ...overrides,
});

/** The photographer in the list, as Sales reads them: no rating. */
export const framesUnrated: VendorListItem = {
  ...SUMMARY,
  otherCategories: [...SUMMARY.otherCategories],
  coverUrl: null,
};

/** The same, as the Vendor Coordinator reads them. */
export const framesListed: VendorListItem = { ...framesUnrated, internalRating: 5 };

/** The caterer, whom nobody has rated. */
export const copperListed: VendorListItem = {
  id: COPPER_ID,
  name: "Copper Pot Caterers",
  status: "prospective",
  primaryCategory: CATERING,
  otherCategories: [],
  baseCity: null,
  serviceArea: "All of Rajasthan",
  coverUrl: null,
  internalRating: null,
};

export const pictureFixture = (overrides: Partial<VendorMediaItem> = {}): VendorMediaItem => ({
  id: PICTURE_ID,
  kind: "image",
  caption: "Pheras at sunset",
  scanStatus: "clean",
  visibility: "client",
  rightsStatus: "owned",
  thumbnailUrl: "https://files.example/thumb.jpg",
  createdAt: "2026-11-01T06:30:00.000Z",
  ...overrides,
});

export const clientViewFixture = (overrides: Partial<VendorClientView> = {}): VendorClientView => ({
  id: FRAMES_ID,
  name: "Monsoon Frames",
  categories: ["Photography", "Videography"],
  baseCity: "Udaipur",
  serviceArea: "Rajasthan",
  description: "Quiet, natural photographs.",
  gallery: [
    {
      id: PICTURE_ID,
      kind: "image",
      caption: "Pheras at sunset",
      purpose: null,
      subjectId: null,
      thumbnailUrl: "https://files.example/thumb.jpg",
      mediumUrl: "https://files.example/medium.jpg",
      webUrl: "https://files.example/web.jpg",
    },
  ],
  videos: [],
  ...overrides,
});

const ASHA = { id: id("0041"), name: "Asha Verma" };

/** Days heard this week, and others heard too long ago to count on. */
const DAYS = [
  {
    id: DAYS_ID,
    dateFrom: "2027-02-12",
    dateTo: "2027-02-14",
    status: "available",
    source: "Their studio",
    note: null,
    verifiedAt: "2026-11-02T06:30:00.000Z",
    verifiedBy: ASHA,
    isStale: false,
  },
  {
    id: OLD_DAYS_ID,
    dateFrom: "2027-03-05",
    dateTo: "2027-03-05",
    status: "tentative",
    source: null,
    note: null,
    verifiedAt: "2026-09-02T06:30:00.000Z",
    verifiedBy: ASHA,
    isStale: true,
  },
];

const answersFor = (method: string | undefined, read: unknown, saved: unknown) =>
  ok(method === undefined || method === "GET" ? read : saved);

/** What one vendor's own page and its parts answer. */
const ONE_VENDOR: Readonly<Record<string, Route>> = {
  [FRAMES]: (init) => (init?.method === "DELETE" ? ok({ id: FRAMES_ID }) : ok(vendorFixture())),
  [`${FRAMES}/client-view`]: () => ok(clientViewFixture()),
  [`${FRAMES}/portfolio`]: () =>
    ok({
      items: [
        pictureFixture(),
        pictureFixture({
          id: WAITING_ID,
          caption: "Family portrait",
          visibility: "internal",
          rightsStatus: "consent_required",
        }),
      ],
      nextCursor: null,
    }),
  [`${FRAMES}/portfolio/${PICTURE_ID}`]: (init) =>
    init?.method === "DELETE" ? ok({ id: PICTURE_ID }) : ok(pictureFixture()),
  [`${FRAMES}/contact`]: () =>
    ok({ contactName: "Studio desk", phone: "+911234567041", email: null }),
  [`${FRAMES}/notes`]: () => ok({ internalRating: 5, internalNotes: "Book them early." }),
  [`${FRAMES}/bank-details`]: () => ok({ paper: null }),
  [`${FRAMES}/bank-details/file`]: () =>
    ok({ paper: { versionNumber: 1, addedAt: "2026-11-06T06:30:00.000Z" } }),
  [`${FRAMES}/availability`]: (init) => answersFor(init?.method, { items: DAYS }, DAYS[0]),
  [`${FRAMES}/availability/${DAYS_ID}`]: () => ok(DAYS[0]),
  [`${FRAMES}/weddings`]: () => ok({ items: [], nextCursor: null }),
  [`${FRAMES}/quotes`]: () => ok({ items: [], nextCursor: null }),
  [`${FRAMES}/availability/${OLD_DAYS_ID}/confirm`]: () => ok({ ...DAYS[1], isStale: false }),
};

/** What the list, its counts and the kinds of work answer. */
const THE_LIST: Readonly<Record<string, Route>> = {
  [VENDORS]: (init) =>
    answersFor(
      init?.method,
      { items: [copperListed, framesListed], nextCursor: null },
      vendorFixture({ id: NEW_VENDOR_ID, name: "Henna Corner" }),
    ),
  [`${VENDORS}/counts`]: () =>
    ok({
      total: 2,
      categories: [PHOTOGRAPHY_ID, FILM_ID].map((categoryId) => ({ categoryId, count: 1 })),
    }),
  [`${VENDORS}/status`]: () => ok({ changed: 2 }),
  "/vendors-admin/work": () => ok({ items: [] }),
  [CATEGORIES]: (init) => answersFor(init?.method, { items: CATEGORY_LIST }, CATEGORY_LIST[0]),
  [`${CATEGORIES}/${PHOTOGRAPHY_ID}`]: () => ok(CATEGORY_LIST[0]),
};

/** The API for the vendor screens; `routes` replaces or adds a path's answer. */
export const vendorsApi = (
  me: MeResponse,
  routes: Readonly<Record<string, Route>> = {},
): WeddingsApi => weddingsApi(me, { ...THE_LIST, ...ONE_VENDOR, ...routes });
