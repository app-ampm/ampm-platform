import type { MeResponse, VendorOptionItem, VendorWeddingItem, WeddingVendors } from "@ampm/core";

import { ok, type Route } from "../../test/api";
import {
  CATERING_ID,
  COPPER_ID,
  FRAMES_ID,
  PHOTOGRAPHY_ID,
  vendorsApi,
  type WeddingsApi,
} from "../vendors/vendors.test-utils";
import { functionRoutes, SANGEET } from "../wedding-functions/wedding-functions.test-utils";
import { WEDDING_ID } from "../weddings/weddings.test-utils";

/*
 * Test helpers for a wedding's vendors (D-330): one the family chose, one it has still to answer, one it has not
 * been sent and one it turned down, with the API that answers for them. Tests only; every name is made up.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-00000011${suffix}`;

const ON_THE_WEDDING = `/projects-admin/weddings/${WEDDING_ID}`;
export const WEDDING_VENDORS = `${ON_THE_WEDDING}/vendors`;
const NONE = { minor: 0, currency: "INR" };
export const SHUTTER_ID = id("0101");
const LANE_ID = id("0102");

export const RHEA = { id: id("0201"), name: "Rhea Sharma" };
export const KABIR = { id: id("0202"), name: "Kabir Malhotra" };
export const MESSAGE_ID = id("0301");

const PHOTOGRAPHY = { id: PHOTOGRAPHY_ID, name: "Photography" };
const CATERING = { id: CATERING_ID, name: "Catering" };
export const FOR_SANGEET = {
  id: SANGEET.id,
  name: SANGEET.name,
  functionDate: SANGEET.functionDate,
};
/** A reader of availability has these; anyone else's option carries no `days` at all. */
export const FREE = {
  from: "2027-02-12",
  to: "2027-02-14",
  availability: { status: "available", verifiedAt: "2026-11-02T06:30:00.000Z", isStale: false },
  warnings: [],
} as const;
export const TAKEN = {
  from: "2027-02-13",
  to: "2027-02-13",
  availability: { status: "booked", verifiedAt: "2026-11-02T06:30:00.000Z", isStale: false },
  warnings: ["booked", "another_wedding"],
} as const;

export type Answer = NonNullable<VendorOptionItem["answer"]>;
export const answerFixture = (overrides: Partial<Answer> = {}): Answer => ({
  decision: "selected",
  comment: "We love their light",
  decidedBy: RHEA,
  decidedAt: "2026-11-05T06:30:00.000Z",
  recordedBy: null,
  evidenceDocumentId: null,
  ...overrides,
});

/** One vendor offered for the whole wedding and not sent yet, without what it said of its days. */
export const optionFixture = (overrides: Partial<VendorOptionItem> = {}): VendorOptionItem => ({
  id: id("0001"),
  vendor: {
    id: FRAMES_ID,
    name: "Monsoon Frames",
    status: "preferred",
    baseCity: "Udaipur",
    coverUrl: null,
  },
  category: PHOTOGRAPHY,
  function: null,
  scopeText: "Two photographers for every function.",
  status: "option",
  presentedAt: null,
  remindedAt: null,
  isAwaitingReply: false,
  answer: null,
  isPick: false,
  cancelReason: null,
  internalNotes: null,
  isContactShared: false,
  updatedAt: "2026-11-05T06:30:00.000Z",
  ...overrides,
});

const SENT_AT = "2026-11-03T06:30:00.000Z";
const vendorOf = (vendorId: string, name: string): VendorOptionItem["vendor"] => ({
  id: vendorId,
  name,
  status: "active",
  baseCity: "Jaipur",
  coverUrl: null,
});

export const CHOSEN: VendorOptionItem = {
  ...optionFixture({ status: "selected", presentedAt: SENT_AT, answer: answerFixture() }),
  days: { ...FREE, warnings: [] },
};
/** With the family, though the vendor is booked that night. */
export const WAITING: VendorOptionItem = {
  ...optionFixture({
    id: id("0002"),
    vendor: vendorOf(SHUTTER_ID, "Second Shutter"),
    function: FOR_SANGEET,
    presentedAt: SENT_AT,
    internalNotes: "Ask for the album price.",
  }),
  days: { ...TAKEN, warnings: [...TAKEN.warnings] },
};
export const NOT_SENT: VendorOptionItem = {
  ...optionFixture({
    id: id("0003"),
    vendor: vendorOf(COPPER_ID, "Copper Pot"),
    category: CATERING,
  }),
  days: { ...FREE, availability: null, warnings: ["not_asked"] },
};
export const TURNED_DOWN: VendorOptionItem = {
  ...optionFixture({
    id: id("0004"),
    vendor: vendorOf(LANE_ID, "Lane Kitchen"),
    category: CATERING,
    status: "declined",
    presentedAt: SENT_AT,
    answer: answerFixture({ decision: "declined", comment: null }),
  }),
  days: { ...FREE, warnings: [] },
};
export const EVERY = [CHOSEN, WAITING, NOT_SENT, TURNED_DOWN] as const;

/** One of a vendor's weddings on its own page, as somebody who knows none of AMPM's costs reads it. */
export const vendorWeddingFixture = (
  overrides: Partial<VendorWeddingItem> = {},
): VendorWeddingItem => ({
  id: id("0001"),
  wedding: { id: WEDDING_ID, name: "Ananya & Kabir" },
  category: PHOTOGRAPHY,
  function: null,
  from: "2027-02-12",
  to: "2027-02-14",
  status: "selected",
  isPresented: true,
  ...overrides,
});

/** On the wedding's team without running it, as a Vendor Coordinator is. */
export { ON_IT } from "../wedding-functions/wedding-functions.test-utils";

export interface FamilyStanding {
  readonly approvers?: WeddingVendors["approvers"];
  readonly routes?: Readonly<Record<string, Route>>;
}

/** The API for a wedding's vendors: every write answers with the option as it stood. */
export function optionsApi(
  me: MeResponse,
  options: readonly VendorOptionItem[] = EVERY,
  { approvers = [RHEA, KABIR], routes = {} }: FamilyStanding = {},
): WeddingsApi {
  const ofOption = (option: VendorOptionItem): [string, Route][] => {
    const own = `${WEDDING_VENDORS}/${option.id}`;
    return [
      [own, () => ok(option)],
      [`${own}/cancel`, () => ok({ ...option, status: "cancelled" })],
      [`${own}/decision`, () => ok(option)],
      [`${own}/evidence`, () => ok({ documentId: MESSAGE_ID })],
      [`${own}/comments`, () => ok({ items: [], nextCursor: null })],
      [
        `${own}/contact`,
        () => ok({ contactName: "Booking desk", phone: "+911234567041", email: null }),
      ],
      [`${own}/contact-sharing`, () => ok({ ...option, isContactShared: !option.isContactShared })],
      [`${own}/deliverables`, () => ok({ items: [], finished: null })],
      [`${own}/notes`, () => ok({ internalRating: 4, internalNotes: "Came late once." })],
    ];
  };
  return vendorsApi(me, {
    ...functionRoutes(),
    [WEDDING_VENDORS]: (init) =>
      ok(init?.method === "POST" ? { items: [NOT_SENT] } : { items: options, approvers }),
    [`${WEDDING_VENDORS}/send`]: () => ok({ items: [NOT_SENT] }),
    [`${WEDDING_VENDORS}/remind`]: () => ok({ reminded: approvers.length }),
    [`${ON_THE_WEDDING}/vendor-proposals`]: () => ok({ items: [] }),
    [`${ON_THE_WEDDING}/vendor-quotes`]: () => ok({ items: [] }),
    [`${ON_THE_WEDDING}/contracts/suppliers`]: () => ok({ items: [] }),
    [`${ON_THE_WEDDING}/bills`]: () => ok({ items: [], totals: { billed: NONE, paid: NONE } }),
    ...Object.fromEntries(options.flatMap(ofOption)),
    ...routes,
  });
}
