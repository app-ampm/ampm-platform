import {
  marginPercent,
  type MeResponse,
  type VendorOptionItem,
  type VendorProposalItem,
  type VendorProposalPlaces,
  type VendorProposalWithCost,
  type VendorQuote,
} from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { rupees } from "../wedding-budget/wedding-budget.test-utils";
import { EVERY, optionsApi, RHEA, WAITING } from "../wedding-vendors/wedding-vendors.test-utils";
import { WEDDING_ID, type WeddingsApi } from "../weddings/weddings.test-utils";

/*
 * Test helpers for what a wedding's vendors ask and what its family is offered (D-332), read on 6 November 2026: the
 * quotes and the versions of Second Shutter, whom the family has, for the sangeet. Every figure is made up.
 */

const id = (last: string): string => `018f0000-0000-7000-8000-00000012${last.padStart(4, "0")}`;

export const PRICES = `/projects-admin/weddings/${WEDDING_ID}/vendor-proposals`;
export const QUOTES = `/projects-admin/weddings/${WEDDING_ID}/vendor-quotes`;
export const LINE = { id: id("b1"), title: "Photography for the sangeet" };
export const PHOTOS_CATEGORY = { id: id("b2"), name: "Photography" };
export const QUESTION_ID = id("a1");

const VINAY = { id: id("d1"), name: "Vinay Vendors" };

export const quoteFixture = (overrides: Partial<VendorQuote> = {}): VendorQuote => ({
  id: id("1"),
  optionId: WAITING.id,
  versionNumber: 2,
  amount: rupees(200_000),
  receivedOn: "2026-11-03",
  validUntil: "2026-12-31",
  standing: "current",
  internalNotes: "Without the album.",
  hasFile: false,
  isUsed: false,
  addedBy: VINAY,
  updatedAt: "2026-11-03T06:30:00.000Z",
  ...overrides,
});

/** The one they sent before, which the family saw a price built on. */
export const EARLIER_QUOTE = quoteFixture({
  id: id("2"),
  versionNumber: 1,
  amount: rupees(240_000),
  receivedOn: "2026-10-28",
  validUntil: null,
  standing: "replaced",
  internalNotes: null,
  hasFile: true,
  isUsed: true,
});

/** A version nobody of the family has seen: ₹2,50,000, of which AMPM keeps a fifth. */
export function versionFixture(
  overrides: Partial<VendorProposalWithCost> = {},
): VendorProposalWithCost {
  const { amount, cost } = { amount: rupees(250_000), cost: rupees(200_000), ...overrides };
  return {
    id: id("11"),
    optionId: WAITING.id,
    versionNumber: 1,
    title: "Photography",
    description: null,
    inclusions: ["Two photographers", "An album"],
    amount,
    validUntil: null,
    status: "draft",
    hasFile: false,
    budgetLine: null,
    shared: null,
    approvalId: null,
    answer: null,
    updatedAt: "2026-11-04T06:30:00.000Z",
    cost,
    margin: cost && rupees((amount.minor - cost.minor) / 100),
    marginPercent: cost && marginPercent(amount, cost),
    quote: { id: id("1"), versionNumber: 2 },
    ...overrides,
  };
}

export const DRAFT = versionFixture();
const SHARED = {
  budgetLine: LINE,
  shared: { at: "2026-11-04T06:30:00.000Z", by: VINAY },
  approvalId: QUESTION_ID,
} as const;
/** The family is deciding on it. */
export const WITH_THEM = versionFixture({ status: "shared", ...SHARED });
/** Rhea said yes to it, and the price is locked. */
export const AGREED = versionFixture({
  status: "accepted",
  ...SHARED,
  answer: { at: "2026-11-05T06:30:00.000Z", by: RHEA, comment: null },
});
/** Rhea would have it another way. */
export const TO_CHANGE = versionFixture({
  status: "revision_requested",
  ...SHARED,
  answer: { at: "2026-11-05T06:30:00.000Z", by: RHEA, comment: "Without the album, please" },
});
/** The version after one of those, still the team's alone. */
export const SECOND_DRAFT = versionFixture({
  id: id("12"),
  versionNumber: 2,
  amount: rupees(240_000),
});

/** The same for someone who may not know what it costs AMPM: the server leaves that out. */
export function withoutCost(version: VendorProposalWithCost): VendorProposalItem {
  const { cost: _cost, margin: _margin, marginPercent: _percent, quote: _quote, ...rest } = version;
  return rest;
}

export const PLACES: VendorProposalPlaces = {
  lines: [
    {
      ...LINE,
      categoryName: "Photography",
      functionId: null,
      isDeciding: false,
      agreedWith: null,
    },
    {
      id: id("b3"),
      title: "Band and sound",
      categoryName: "Music and artists",
      functionId: null,
      isDeciding: true,
      agreedWith: null,
    },
    {
      id: id("b4"),
      title: "Dinner for the sangeet",
      categoryName: "Food and drink",
      functionId: null,
      isDeciding: false,
      agreedWith: { optionId: id("ff"), vendorName: "Copper Pot" },
    },
  ],
  categories: [PHOTOS_CATEGORY, { id: id("b5"), name: "Other" }],
};

interface PriceAnswers {
  readonly versions?: readonly VendorProposalItem[];
  readonly quotes?: readonly VendorQuote[];
  readonly options?: readonly VendorOptionItem[];
  readonly routes?: Readonly<Record<string, Route>>;
}

/** The API of a wedding whose vendors ask this and whose family is offered that; every write answers with a draft. */
export function pricesApi(
  me: MeResponse,
  { versions = [], quotes = [], options = EVERY, routes = {} }: PriceAnswers = {},
): WeddingsApi {
  const ofVersion = (version: VendorProposalItem): [string, Route][] =>
    ["", "/share", "/withdraw", "/file"].map((end) => [
      `${PRICES}/${version.id}${end}`,
      () => ok(version),
    ]);
  const ofQuote = (quote: VendorQuote): [string, Route][] => {
    const left = { items: quotes.filter((each) => each.id !== quote.id) };
    return [
      [`${QUOTES}/${quote.id}`, (init) => ok(init?.method === "DELETE" ? left : quote)],
      [`${QUOTES}/${quote.id}/file`, () => ok({ ...quote, hasFile: true })],
    ];
  };
  return optionsApi(me, options, {
    routes: {
      [PRICES]: (init) => ok(init?.method === "POST" ? DRAFT : { items: versions }),
      [`${PRICES}/places`]: () => ok(PLACES),
      [QUOTES]: (init) => ok(init?.method === "POST" ? quoteFixture() : { items: quotes }),
      ...Object.fromEntries([...versions.flatMap(ofVersion), ...quotes.flatMap(ofQuote)]),
      ...routes,
    },
  });
}
