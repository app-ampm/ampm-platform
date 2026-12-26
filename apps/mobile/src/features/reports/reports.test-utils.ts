import {
  marginPercent,
  type AccountLeft,
  type AnswerReportRow,
  type BudgetReport,
  type BudgetReportRow,
  type ClosingReport,
  type ClosingReportRow,
  type FunctionReport,
  type FunctionReportRow,
  type GuestReportRow,
  type HotelRequestReportRow,
  type MarginReport,
  type MarginReportRow,
  type MeResponse,
  type ProgressReportRow,
  type ReportedWedding,
  type VendorReportRow,
} from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { rupees } from "../wedding-budget/wedding-budget.test-utils";
import { OTHER_WEDDING_ID, WEDDING_ID, weddingsApi } from "../weddings/weddings.test-utils";

/* Reports for the tests of their screens: a row or two of each, with what they come to. Tests only. */

const id = (suffix: string): string => `018f0000-0000-7000-8000-0000000f${suffix}`;

export const ANSWER_ID = id("0001");
export const VENDOR_ID = id("0002");
export const REQUEST_ID = id("0003");

export const REPORTED: ReportedWedding = {
  id: WEDDING_ID,
  code: "AMPM-2026-001",
  name: "Ananya & Kabir",
  client: "The Sharma wedding",
  dateFrom: "2027-02-12",
  dateTo: "2027-02-14",
  datesTentative: false,
  status: "planning",
};
export const OTHER_REPORTED: ReportedWedding = {
  ...REPORTED,
  id: OTHER_WEDDING_ID,
  name: "Meera & Dev",
  datesTentative: true,
};

export const PROGRESS_ROW: ProgressReportRow = {
  wedding: REPORTED,
  lead: "Priya Manager",
  tasks: { open: 4, late: 1, done: 6 },
  answers: { waiting: 2, late: 0, given: 3 },
  next: { kind: "task", title: "Book the band", day: "2026-11-09" },
};

export const ANSWER_ROW: AnswerReportRow = {
  id: ANSWER_ID,
  wedding: { id: WEDDING_ID, name: "Ananya & Kabir" },
  recordType: "design_version",
  title: "Mandap with marigolds",
  askedAt: "2026-10-30T06:30:00.000Z",
  askedBy: "Chitra Creative",
  answerBy: "2026-11-04",
  status: "submitted",
  answeredAt: null,
  isLate: true,
  daysTaken: null,
};
export const ANSWERS = {
  waiting: 1,
  late: 1,
  approved: 3,
  changesAsked: 1,
  declined: 0,
  inTime: 3,
  usualDays: 3,
};

/** 22 come of the 40 asked, a "maybe" among those still waited for. */
export const GUEST_ROW: GuestReportRow = {
  id: id("0021"),
  name: "Sangeet",
  kind: "sangeet",
  date: "2027-02-13",
  startTime: "19:30",
  wedding: { id: WEDDING_ID, name: "Ananya & Kabir" },
  invited: 40,
  coming: 22,
  notComing: 9,
  maybe: 1,
  noReply: 8,
  diets: [
    { diet: "veg", guests: 12 },
    { diet: "jain", guests: 3 },
    { diet: "non_veg", guests: 5 },
    { diet: "eggetarian", guests: 1 },
    { diet: null, guests: 1 },
  ],
  children: 4,
  infants: 1,
};
export const GUESTS = {
  people: { invited: 40, coming: 22, waiting: 9 },
  households: { invited: 12, waiting: 3 },
};

export const BUDGET_FIGURES = {
  planned: rupees(5_000_000),
  approved: rupees(4_000_000),
  overPlan: rupees(-100_000),
  received: rupees(600_000),
  late: rupees(200_000),
};
export const BUDGET_ROW: BudgetReportRow = {
  wedding: REPORTED,
  lines: 10,
  approvedLines: 7,
  ...BUDGET_FIGURES,
};
export const BUDGETS: BudgetReport["summary"] = { weddings: 1, ...BUDGET_FIGURES };

/** What the families approved, what it costs AMPM, and what that leaves. */
const left = (approved: number, cost: number) => ({
  approved: rupees(approved),
  cost: rupees(cost),
  margin: rupees(approved - cost),
  marginPercent: marginPercent(rupees(approved), rupees(cost)),
});

export const MARGIN_ROW: MarginReportRow = {
  wedding: REPORTED,
  ...left(4_000_000, 3_356_000),
  spent: rupees(1_000_000),
  overspent: rupees(0),
  uncosted: 0,
};
export const OTHER_MARGIN_ROW: MarginReportRow = {
  ...MARGIN_ROW,
  wedding: OTHER_REPORTED,
  ...left(4_000_000, 3_040_000),
};
export const MARGINS: MarginReport["summary"] = {
  weddings: 2,
  ...left(8_000_000, 6_396_000),
  spent: rupees(2_000_000),
  overspent: rupees(0),
  uncosted: 0,
  target: { percent: 18, under: 1 },
};

export const VENDOR_ROW: VendorReportRow = {
  id: id("0011"),
  wedding: { id: WEDDING_ID, name: "Ananya & Kabir" },
  vendor: { id: VENDOR_ID, name: "Marigold Lane" },
  category: "Décor",
  function: null,
  status: "selected",
  contract: "unsigned",
  brings: { total: 5, accepted: 3, late: 1 },
  payment: "late",
};

export const REQUEST_ROW: HotelRequestReportRow = {
  id: REQUEST_ID,
  client: "The Sharma wedding",
  wedding: null,
  hotel: "Raj Niwas Palace",
  sentAt: "2026-10-20T06:30:00.000Z",
  status: "client_decision",
  outcome: null,
  holder: null,
  hoursToReply: 5,
  visits: { held: 1, next: null },
  offer: { amount: rupees(4_200_000), isAccepted: true },
  steps: { total: 0, done: 0, late: 0 },
};

/** To come: two checks of twelve are open, and its sheet was changed after the crew had it. */
export const FUNCTION_ROW: FunctionReportRow = {
  id: id("0031"),
  wedding: { id: WEDDING_ID, name: "Ananya & Kabir" },
  name: "Sangeet",
  date: "2027-02-13",
  startTime: "19:30",
  endTime: "23:30",
  readiness: "blocked",
  checks: { total: 12, met: 10, stuck: 1 },
  cues: { total: 14, done: 0, skipped: 0 },
  sent: { version: 3, at: "2027-02-10T06:30:00.000Z", isBehind: true },
  minutesLate: null,
};
export const FUNCTIONS: FunctionReport["summary"] = {
  functions: 6,
  toCome: 5,
  ready: 2,
  stuck: 1,
  unsent: 3,
  begun: 1,
  late: 1,
};

export const CLOSING_ROW: ClosingReportRow = {
  wedding: { ...REPORTED, status: "closure" },
  lead: "Priya Manager",
  lateTasks: 2,
  incidents: { open: 1, serious: 1, fixed: 3 },
  closing: { left: 4, closedOn: null },
  account: "reconciled",
};
export const CLOSING: ClosingReport["summary"] = {
  weddings: 5,
  withOpen: 2,
  lateTasks: 3,
  openIncidents: 1,
  seriousIncidents: 1,
  closing: 1,
  accountsToApprove: 1,
};

/** What a wedding was billed for, what it cost, and what that leaves: Finance's and the Super Admin's alone. */
export const LEFT: AccountLeft = {
  billed: rupees(4_000_000),
  cost: rupees(3_356_000),
  margin: rupees(644_000),
  marginPercent: marginPercent(rupees(4_000_000), rupees(3_356_000)),
};

/** The answer to a Project Manager holds no such field; the one to Finance and the Super Admin does. */
const closingPage = (me: MeResponse): Route => {
  const other = {
    ...CLOSING_ROW,
    wedding: OTHER_REPORTED,
    closing: null,
    account: "draft",
  } as const;
  if (!me.roles.some((role) => role === "SA" || role === "FA"))
    return page(CLOSING, [CLOSING_ROW, other]);
  return page({ ...CLOSING, left: LEFT }, [
    { ...CLOSING_ROW, left: LEFT },
    { ...other, left: null },
  ]);
};

const REPORTS = "/projects-admin/reports";
const page =
  (summary: unknown, items: readonly unknown[]): Route =>
  () =>
    ok({ summary, items, nextCursor: null, truncated: false });

/** The API with every report in it, for whoever asks: the screens ask only for those the person has. */
export const reportsApi = (me: MeResponse, routes: Readonly<Record<string, Route>> = {}) =>
  weddingsApi(me, {
    [`${REPORTS}/weddings`]: page(
      { weddings: 2, withLate: 1, lateTasks: 1, waitingAnswers: 2, lateAnswers: 0 },
      [PROGRESS_ROW, { ...PROGRESS_ROW, wedding: OTHER_REPORTED, next: null }],
    ),
    [`${REPORTS}/answers`]: page(ANSWERS, [ANSWER_ROW]),
    [`${REPORTS}/guests`]: page(GUESTS, [GUEST_ROW]),
    [`${REPORTS}/budgets`]: page(BUDGETS, [BUDGET_ROW]),
    [`${REPORTS}/margins`]: page(MARGINS, [OTHER_MARGIN_ROW, MARGIN_ROW]),
    [`${REPORTS}/vendors`]: page(
      { vendors: 5, chosen: 3, signed: 2, withLate: 1, latePayments: 1 },
      [VENDOR_ROW],
    ),
    [`${REPORTS}/functions`]: page(FUNCTIONS, [FUNCTION_ROW]),
    [`${REPORTS}/closing`]: closingPage(me),
    [`${REPORTS}/hotel-requests`]: page(
      { requests: 8, visited: 4, offered: 3, accepted: 2, booked: 2, usualHoursToReply: 5 },
      [REQUEST_ROW],
    ),
    "/crm/reports/lead-funnel": () =>
      ok({
        total: 4,
        byStatus: [
          { status: "new", count: 3 },
          { status: "converted", count: 1 },
        ],
        bySource: [],
      }),
    ...routes,
  });
