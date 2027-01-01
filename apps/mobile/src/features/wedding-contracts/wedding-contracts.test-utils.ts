import type {
  BudgetLineInternalView,
  ClientContract,
  MeResponse,
  SupplierContract,
  WeddingBudgetFinance,
  WeddingContract,
} from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { PRICES, QUOTES } from "../vendor-prices/vendor-prices.test-utils";
import {
  budgetApi,
  BUDGET,
  costsOf,
  FLOWERS,
  HALL,
  LINES,
  rupees,
} from "../wedding-budget/wedding-budget.test-utils";
import { WEDDING_VENDORS } from "../wedding-vendors/wedding-vendors.test-utils";
import {
  CLIENT_ID,
  ENQUIRY_ID,
  HOTEL_ID,
  WEDDING_ID,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";

/* Test helpers for a wedding's contracts: one with each side, and the routes that answer for them. */

const id = (last: string): string => `018f0000-0000-7000-8000-0000000d${last.padStart(4, "0")}`;

const DRAFT = {
  startDate: null,
  endDate: null,
  status: "draft",
  signedAt: null,
  file: null,
  endReason: null,
  internalNotes: null,
  updatedAt: "2026-11-02T06:30:00.000Z",
} as const;

export const PAPER = {
  id: id("f1"),
  versionNumber: 1,
  addedAt: "2026-11-03T06:30:00.000Z",
};

export const PLANNING: ClientContract = {
  ...DRAFT,
  id: id("1"),
  party: "client",
  title: "Planning the wedding",
  client: { id: CLIENT_ID, name: "The Sharma wedding" },
  amount: rupees(2_400_000),
};

/** Out for a signature, for a line the family approved, with its paper there: ready to be signed. */
export const WITH_PALACE: SupplierContract = {
  ...DRAFT,
  id: id("2"),
  party: "hotel",
  title: "Rooms and the hall for three days",
  startDate: "2027-02-12",
  endDate: "2027-02-14",
  status: "sent",
  file: PAPER,
  internalNotes: "The price holds until December.",
  supplier: { hotelId: HOTEL_ID, optionId: null, name: "Raj Niwas Palace" },
  cost: rupees(820_000),
  enquiryId: ENQUIRY_ID,
  lines: [{ id: HALL.id, title: HALL.title, status: "approved" }],
};

export const SIGNED: SupplierContract = {
  ...WITH_PALACE,
  status: "signed",
  signedAt: "2026-11-05",
  lines: [{ id: HALL.id, title: HALL.title, status: "committed" }],
};

/** For flowers the family has not been asked about. */
export const WITH_FLORIST: SupplierContract = {
  ...DRAFT,
  id: id("3"),
  party: "vendor",
  title: "Flowers for the sangeet",
  supplier: { hotelId: null, optionId: null, name: "Marigold Lane" },
  cost: rupees(300_000),
  enquiryId: null,
  lines: [{ id: FLOWERS.id, title: FLOWERS.title, status: "draft" }],
};

export const CONTRACTS = `/projects-admin/weddings/${WEDDING_ID}/contracts`;

export const contractAt = ({ party, id: contractId }: WeddingContract): string =>
  `${CONTRACTS}/${party === "client" ? "client" : "suppliers"}/${contractId}`;

/** The budget's costs, each line saying which of these contracts it is on. */
function costsUnder(
  lines: readonly BudgetLineInternalView[],
  suppliers: readonly SupplierContract[],
): WeddingBudgetFinance {
  const costs = costsOf(lines);
  const contractOf = (lineId: string) => {
    const on = suppliers.find((contract) => contract.lines.some((line) => line.id === lineId));
    return on ? { id: on.id, supplierName: on.supplier.name, status: on.status } : null;
  };
  return {
    ...costs,
    lines: costs.lines.map((line) => ({ ...line, contract: contractOf(line.id) })),
  };
}

interface ContractAnswers {
  readonly client?: readonly ClientContract[];
  readonly suppliers?: readonly SupplierContract[];
  readonly lines?: readonly BudgetLineInternalView[];
  readonly routes?: Readonly<Record<string, Route>>;
}

/** The API of a wedding with these contracts, for someone. Every write answers with the contract as it was. */
export function contractsApi(
  me: MeResponse,
  {
    client = [PLANNING],
    suppliers = [WITH_PALACE, WITH_FLORIST],
    lines = LINES,
    routes = {},
  }: ContractAnswers = {},
): WeddingsApi {
  const each = [...client, ...suppliers].flatMap((contract): [string, Route][] => {
    const at = contractAt(contract);
    return [
      [at, () => ok(contract)],
      [`${at}/moves`, () => ok(contract)],
      [`${at}/file`, () => ok(contract)],
      [
        `${at}/file/link`,
        () => ok({ url: "/documents/links/paper", expiresAt: "2026-11-06T06:45:00.000Z" }),
      ],
    ];
  });
  return budgetApi(me, {
    lines,
    routes: {
      [`${BUDGET}/costs`]: () => ok(costsUnder(lines, suppliers)),
      [`${CONTRACTS}/client`]: (init) => ok(init?.method === "POST" ? PLANNING : { items: client }),
      [`${CONTRACTS}/suppliers`]: (init) =>
        ok(init?.method === "POST" ? WITH_FLORIST : { items: suppliers }),
      [QUOTES]: () => ok({ items: [] }),
      [PRICES]: () => ok({ items: [] }),
      [WEDDING_VENDORS]: () => ok({ items: [], approvers: [] }),
      ...Object.fromEntries(each),
      ...routes,
    },
  });
}
