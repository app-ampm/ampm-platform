import {
  vendorWorkKey,
  type ClientVendorOption,
  type ClientVendorProposal,
  type ClientWeddingView,
  type MeResponse,
} from "@ampm/core";

import { answered, APPROVAL, KABIR, YOU } from "../approvals/approvals.fixtures";
import { onWedding, OWN_WEDDING, SANGEET } from "../own-weddings/own-weddings.fixtures";
import { jsonResponse, ME_SUBSCRIBER, portalApi, type Handler } from "../portal/portal.fixtures";

/*
 * Test fixtures for the vendors a family was sent (CP-26, CP-27): three photographers for the whole wedding, a
 * decorator they chose for the sangeet, and the API that answers for them. Every name is made up.
 */

const id = (last: string): string => `018f0000-0000-7000-8000-0000000d${last.padStart(4, "0")}`;
const rupees = (amount: number) => ({ minor: amount * 100, currency: "INR" as const });

export const PHOTOGRAPHY = { id: id("c1"), name: "Photography" };
export const DECOR = { id: id("c2"), name: "Décor" };
export const FOR_SANGEET = {
  id: SANGEET.id,
  name: SANGEET.name,
  functionDate: SANGEET.functionDate,
};
/** What the address calls each kind of work. */
export const PHOTOGRAPHY_WORK = vendorWorkKey({ category: PHOTOGRAPHY, function: null });
export const DECOR_WORK = vendorWorkKey({ category: DECOR, function: FOR_SANGEET });

type Vendor = ClientVendorOption["vendor"];
const vendor = (last: string, name: string, over: Partial<Vendor> = {}): Vendor => ({
  id: id(last),
  name,
  baseCity: "Jaipur",
  serviceArea: "Rajasthan",
  description: "Quiet photographs in daylight.",
  coverUrl: null,
  ...over,
});

/** AMPM's pick, with a price that waits for a yes by 29 December. */
export const LUMEN: ClientVendorOption = {
  id: id("1"),
  vendor: vendor("a1", "Lumen and Lace"),
  category: PHOTOGRAPHY,
  function: null,
  scopeText: "Two photographers for every function.",
  presentedAt: "2026-12-20T06:30:00.000Z",
  standing: "open",
  isPick: true,
  answer: null,
  canDecide: true,
};
/** Without a price yet, or words of AMPM's about them. */
export const SLOW_LIGHT: ClientVendorOption = {
  ...LUMEN,
  id: id("2"),
  vendor: vendor("a2", "Slow Light Studio", { description: null }),
  scopeText: "Portraits of both families.",
  isPick: false,
};
export const OLD_LENS: ClientVendorOption = {
  ...LUMEN,
  id: id("3"),
  vendor: vendor("a3", "Old Lens"),
  isPick: false,
};
/** Whom they chose for the sangeet, at a price they agreed. */
export const MARIGOLD: ClientVendorOption = {
  ...LUMEN,
  id: id("4"),
  vendor: vendor("a4", "Marigold Lane"),
  category: DECOR,
  function: FOR_SANGEET,
  standing: "chosen",
  isPick: false,
  answer: {
    decision: "selected",
    comment: null,
    decidedBy: KABIR,
    decidedAt: "2026-12-21T06:30:00.000Z",
    recordedByAmpm: false,
  },
  canDecide: false,
};
export const PHOTOGRAPHERS = [LUMEN, SLOW_LIGHT, OLD_LENS] as const;

type Answer = NonNullable<ClientVendorOption["answer"]>;
/** The same vendor once the reader has answered on 21 December. */
export const answeredBy = (
  option: ClientVendorOption,
  decision: Answer["decision"],
  comment: string | null = null,
): ClientVendorOption => ({
  ...option,
  standing: decision === "declined" ? "declined" : decision === "selected" ? "chosen" : "open",
  canDecide: decision === "shortlisted",
  answer: {
    decision,
    comment,
    decidedBy: YOU,
    decidedAt: "2026-12-21T06:30:00.000Z",
    recordedByAmpm: false,
  },
});

const PRICE_ID = id("51");
/** ₹4,50,000 for the photographs, for either of the two to say yes to by 29 December. */
export const LUMEN_PRICE: ClientVendorProposal = {
  id: PRICE_ID,
  optionId: LUMEN.id,
  vendor: { id: LUMEN.vendor.id, name: LUMEN.vendor.name },
  category: PHOTOGRAPHY,
  function: null,
  versionNumber: 1,
  title: "The wedding in photographs",
  description: "Every function, from the first guest.",
  inclusions: ["Two photographers", "An album"],
  amount: rupees(450_000),
  validUntil: null,
  standing: "waiting",
  hasFile: false,
  sharedAt: "2026-12-20T06:30:00.000Z",
  approval: {
    ...APPROVAL,
    id: id("61"),
    recordType: "vendor_proposal",
    recordId: PRICE_ID,
    title: "Lumen and Lace: The wedding in photographs",
    hotel: null,
    amount: rupees(450_000),
    opens: { entityType: "vendor_assignment", entityId: LUMEN.id },
    versionNumber: 1,
  },
};

/** The version after it, for ₹4,00,000, that waits in its place. */
export const LUMEN_NEWER_PRICE: ClientVendorProposal = {
  ...LUMEN_PRICE,
  id: id("53"),
  versionNumber: 2,
  amount: rupees(400_000),
  approval: { ...LUMEN_PRICE.approval, id: id("63"), recordId: id("53"), versionNumber: 2 },
};

/** A price that no longer asks for anything, with what the reader said to it. */
export const settledPrice = (
  price: ClientVendorProposal,
  standing: "accepted" | "declined" | "changes_asked",
  comment: string | null = null,
): ClientVendorProposal => {
  const decision = {
    accepted: "approved",
    declined: "rejected",
    changes_asked: "revision_requested",
  } as const;
  const answers = [answered({ approver: YOU, decision: decision[standing], comment })];
  const status = decision[standing];
  return { ...price, standing, approval: { ...price.approval, status, answers, canDecide: false } };
};

export const MARIGOLD_PRICE: ClientVendorProposal = settledPrice(
  {
    ...LUMEN_PRICE,
    id: id("52"),
    optionId: MARIGOLD.id,
    vendor: { id: MARIGOLD.vendor.id, name: MARIGOLD.vendor.name },
    category: DECOR,
    function: FOR_SANGEET,
    title: "The sangeet stage",
    amount: rupees(340_000),
    approval: { ...LUMEN_PRICE.approval, id: id("62"), recordId: id("52") },
  },
  "accepted",
);

/** Every vendor and price above. */
export const EVERY_OPTION = [...PHOTOGRAPHERS, MARIGOLD] as const;
export const EVERY_PRICE = [LUMEN_PRICE, MARIGOLD_PRICE] as const;

export const VENDORS_PATH = `/projects/weddings/${OWN_WEDDING.id}/vendors`;
export const ownPath = ({ id: optionId }: ClientVendorOption): string =>
  `${VENDORS_PATH}/${optionId}`;

export interface Sent {
  readonly path: string;
  readonly body: unknown;
}

export interface VendorsShown {
  readonly me?: MeResponse;
  readonly weddings?: readonly ClientWeddingView[];
  readonly options?: readonly ClientVendorOption[];
  readonly prices?: readonly ClientVendorProposal[];
  /** The vendors, once something was sent. */
  readonly after?: readonly ClientVendorOption[];
  readonly extra?: Readonly<Record<string, Handler>>;
}

const data =
  (value: unknown): Handler =>
  () =>
    jsonResponse({ data: value });

/** What one vendor's own page reads, and the answer to it. */
const ofOption = (option: ClientVendorOption): [string, Handler][] => [
  [`GET ${ownPath(option)}/work`, data({ gallery: [], videos: [] })],
  [`GET ${ownPath(option)}/comments`, data({ items: [], nextCursor: null })],
  [`POST ${ownPath(option)}/decision`, data(option)],
];
const ofPrice = ({ approval }: ClientVendorProposal): [string, Handler] => [
  `POST /approvals/${approval.id}/decision`,
  data(approval),
];

/** Passes every request on, and writes down what was sent. */
const writingDown =
  (sent: Sent[], api: typeof fetch): typeof fetch =>
  (input, init) => {
    if (init?.method === "POST") {
      const url = input instanceof Request ? input.url : String(input);
      const body: unknown = typeof init.body === "string" ? JSON.parse(init.body) : null;
      sent.push({ path: new URL(url).pathname, body });
    }
    return api(input, init);
  };

/** The API of a family with vendors to choose from, and everything the screen sent to it. */
export function familyVendorsApi({
  me = onWedding(ME_SUBSCRIBER),
  weddings = [OWN_WEDDING],
  options = EVERY_OPTION,
  prices = EVERY_PRICE,
  after = options,
  extra = {},
}: VendorsShown = {}): { readonly fetch: typeof fetch; readonly sent: readonly Sent[] } {
  const sent: Sent[] = [];
  const api = portalApi(me, {
    "GET /projects/weddings": data({ items: weddings }),
    [`GET ${VENDORS_PATH}`]: () => data({ items: sent.length > 0 ? after : options })(),
    [`GET /projects/weddings/${OWN_WEDDING.id}/vendor-proposals`]: data({ items: prices }),
    [`POST ${VENDORS_PATH}/none`]: data({ items: after }),
    ...Object.fromEntries([...options.flatMap(ofOption), ...prices.map(ofPrice)]),
    ...extra,
  });
  return { sent, fetch: writingDown(sent, api) };
}
