import {
  changeLimits,
  lineMargin,
  sumBudget,
  sumBudgetCosts,
  type BudgetCategoryView,
  type BudgetLineFinanceView,
  type BudgetLineHistory,
  type BudgetLineInternalView,
  type BudgetProposal,
  type MeResponse,
  type Money,
  type StaffApproval,
  type WeddingBudget,
  type WeddingBudgetFinance,
} from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { answered, PALACE } from "../wedding-approvals/wedding-approvals.test-utils";
import {
  ENQUIRY_ID,
  HOTEL_ID,
  WEDDING_ID,
  weddingsApi,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";

/* Test helpers for a wedding's budget: four lines, what they cost AMPM, and the routes that answer for them. */

const id = (last: string): string => `018f0000-0000-7000-8000-0000000b${last.padStart(4, "0")}`;

export const rupees = (amount: number): Money => ({ minor: amount * 100, currency: "INR" });

export const DECOR = { id: id("c1"), name: "Décor" };
export const ROOMS = { id: id("c2"), name: "Venue and rooms" };
export const MUSIC = { id: id("c3"), name: "Music and artists" };
const SANGEET = { id: id("f1"), name: "Sangeet", typeKey: "sangeet" };

export const FLOWERS: BudgetLineInternalView = {
  id: id("1"),
  category: DECOR,
  function: SANGEET,
  title: "Flowers",
  description: "Marigold and jasmine",
  estimate: rupees(400_000),
  approved: null,
  status: "draft",
  side: "vendor",
  clientVisible: false,
  agreed: null,
  promised: [],
  proposal: null,
  asked: null,
  vendorProposal: null,
  vendorsAsked: [],
  internalNotes: null,
  updatedAt: "2026-11-01T06:30:00.000Z",
};

const askedAbout = (amount: number) => ({
  approvalId: id("a1"),
  versionNumber: 1,
  amount: rupees(amount),
  askedAt: "2026-11-04T06:30:00.000Z",
});

/** The family approved it, and it is the hotel's to deliver. */
export const HALL: BudgetLineInternalView = {
  ...FLOWERS,
  id: id("2"),
  category: ROOMS,
  function: null,
  title: "Rooms and the hall",
  description: null,
  estimate: rupees(1_000_000),
  approved: rupees(1_000_000),
  agreed: rupees(1_000_000),
  status: "approved",
  side: "hotel",
  clientVisible: true,
  asked: askedAbout(1_000_000),
};

/** The family is deciding on it. */
export const BAND: BudgetLineInternalView = {
  ...FLOWERS,
  id: id("3"),
  category: MUSIC,
  title: "Band and sound",
  estimate: rupees(250_000),
  status: "proposed",
  clientVisible: true,
  asked: askedAbout(250_000),
};

/** Nobody has said what it will come to. */
export const LIGHTS: BudgetLineInternalView = {
  ...FLOWERS,
  id: id("4"),
  title: "Lights",
  function: null,
  estimate: null,
};

export const LINES = [FLOWERS, HALL, BAND, LIGHTS] as const;

/** What each line costs AMPM; a line that is not here has no cost yet. */
const COSTS: Readonly<Record<string, Money>> = {
  [FLOWERS.id]: rupees(300_000),
  [HALL.id]: rupees(820_000),
};

/** What was spent on each so far; nothing on a line that is not here. */
const SPENT: Readonly<Record<string, Money>> = { [HALL.id]: rupees(100_000) };

export const withCost = (line: BudgetLineInternalView): BudgetLineFinanceView => {
  const cost = COSTS[line.id] ?? null;
  const spent = SPENT[line.id] ?? rupees(0);
  return { ...line, cost, spent, contract: null, ...lineMargin({ ...line, cost }) };
};

/** How far a change goes before others look again, as AMPM starts with (R18). */
const LIMITS = changeLimits.parse({});

const onlyOnce = <T extends { readonly id: string }>(items: readonly T[]): T[] => [
  ...new Map(items.map((item) => [item.id, item])).values(),
];

export function budgetOf(lines: readonly BudgetLineInternalView[]): WeddingBudget {
  const categories = onlyOnce(lines.map(({ category }) => category));
  const functions = onlyOnce(lines.flatMap((line) => (line.function ? [line.function] : [])));
  return {
    total: sumBudget(lines),
    byCategory: categories.map((category) => ({
      category,
      ...sumBudget(lines.filter((line) => line.category.id === category.id)),
    })),
    byFunction: [...functions, null].map((at) => ({
      function: at,
      ...sumBudget(lines.filter((line) => (line.function?.id ?? null) === (at?.id ?? null))),
    })),
    lines: [...lines],
    limits: LIMITS,
  };
}

/** The same with AMPM's costs; `readsAll` is false for a team that reads those of its own lines alone. */
export function costsOf(
  lines: readonly BudgetLineInternalView[],
  readsAll = true,
): WeddingBudgetFinance {
  const { lines: _, ...totals } = budgetOf(lines);
  const costed = lines.map(withCost);
  const costs = {
    total: sumBudgetCosts(costed),
    byCategory: totals.byCategory.map(({ category }) => ({
      categoryId: category.id,
      ...sumBudgetCosts(costed.filter((line) => line.category.id === category.id)),
    })),
    byFunction: totals.byFunction.map(({ function: at }) => ({
      functionId: at?.id ?? null,
      ...sumBudgetCosts(costed.filter((line) => (line.function?.id ?? null) === (at?.id ?? null))),
    })),
  };
  return { ...totals, lines: costed, costs: readsAll ? costs : null };
}

/** One the family accepted, which the budget does not have. */
export const PROPOSAL: BudgetProposal = {
  id: id("91"),
  hotel: { id: HOTEL_ID, name: "Raj Niwas Palace" },
  versionNumber: 3,
  amount: rupees(4_800_000),
  acceptedAt: "2026-11-05T06:30:00.000Z",
};

/** A line made from that proposal. */
export const FROM_PROPOSAL: BudgetLineInternalView = {
  ...HALL,
  id: id("5"),
  title: "Raj Niwas Palace",
  estimate: rupees(4_800_000),
  approved: rupees(4_800_000),
  agreed: rupees(4_800_000),
  asked: null,
  proposal: {
    enquiryId: ENQUIRY_ID,
    versionNumber: 3,
    amount: rupees(4_800_000),
    acceptedAt: "2026-11-05T06:30:00.000Z",
  },
};

const vendorPrice = (last: string, vendorName: string, amount: number) => ({
  optionId: id(last),
  vendorName,
  versionNumber: 1,
  amount: rupees(amount),
});
export const FRAMES_PRICE = vendorPrice("e1", "Monsoon Frames", 360_000);
export const SHUTTER_PRICE = vendorPrice("e2", "Second Shutter", 420_000);

/** The family is choosing between two vendors for it (D-332). */
export const PHOTOS: BudgetLineInternalView = {
  ...FLOWERS,
  id: id("6"),
  title: "Photography",
  vendorsAsked: [FRAMES_PRICE, SHUTTER_PRICE],
};

/** They said yes to one of the two, at its price. */
export const PHOTOS_AGREED: BudgetLineInternalView = {
  ...PHOTOS,
  estimate: rupees(360_000),
  approved: rupees(360_000),
  agreed: rupees(360_000),
  status: "approved",
  clientVisible: true,
  vendorsAsked: [],
  vendorProposal: { ...FRAMES_PRICE, isStanding: true },
};

/** The question about the hall, which Ananya answered with a yes. */
export const ASK: StaffApproval = {
  ...PALACE,
  id: id("a1"),
  recordType: "budget_line",
  recordId: id("b1"),
  title: HALL.title,
  hotel: null,
  amount: rupees(1_000_000),
  opens: { entityType: "budget_line", entityId: HALL.id },
  versionNumber: 1,
  status: "approved",
  requestedAt: "2026-11-04T06:30:00.000Z",
  decidedAt: "2026-11-05T06:30:00.000Z",
  answers: [answered()],
};

export const CATEGORIES: readonly BudgetCategoryView[] = [
  { ...ROOMS, key: "venue_and_rooms", sortOrder: 1, isActive: true },
  { ...DECOR, key: "decor", sortOrder: 2, isActive: true },
  { ...MUSIC, key: "music_and_artists", sortOrder: 3, isActive: true },
];

export const BUDGET = `/projects-admin/weddings/${WEDDING_ID}/budget`;

interface BudgetAnswers {
  readonly lines?: readonly BudgetLineInternalView[];
  readonly readsAllCosts?: boolean;
  readonly proposals?: readonly BudgetProposal[];
  readonly history?: BudgetLineHistory;
  readonly routes?: Readonly<Record<string, Route>>;
}

/** The API of a wedding with these lines on its budget, for someone. */
export function budgetApi(
  me: MeResponse,
  {
    lines = LINES,
    readsAllCosts = true,
    proposals = [],
    history = { asks: [], corrections: [] },
    routes = {},
  }: BudgetAnswers = {},
): WeddingsApi {
  const ofLines = lines.flatMap((line): [string, Route][] => {
    const at = `${BUDGET}/lines/${line.id}`;
    return [
      [at, () => ok(line)],
      [`${at}/costs`, () => ok(withCost(line))],
      [`${at}/history`, () => ok(history)],
      [`${at}/correction`, () => ok(line)],
      [`${at}/approval`, () => ok(line)],
    ];
  });
  return weddingsApi(me, {
    [BUDGET]: () => ok(budgetOf(lines)),
    [`${BUDGET}/costs`]: () => ok(costsOf(lines, readsAllCosts)),
    [`${BUDGET}/lines`]: () => ok(FLOWERS),
    [`${BUDGET}/sharing`]: () => ok(budgetOf(lines)),
    [`${BUDGET}/approvals`]: () => ok(budgetOf(lines)),
    [`${BUDGET}/proposals`]: (init) =>
      init?.method === "POST" ? ok(FROM_PROPOSAL) : ok({ items: proposals }),
    "/projects-admin/budget-categories": () => ok({ items: CATEGORIES }),
    [`/projects-admin/weddings/${WEDDING_ID}/functions`]: () => ok({ items: [] }),
    ...Object.fromEntries(ofLines),
    ...routes,
  });
}
