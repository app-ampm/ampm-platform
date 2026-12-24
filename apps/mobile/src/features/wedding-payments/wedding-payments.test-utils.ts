import type {
  BudgetLineInternalView,
  DueBill,
  DueMilestone,
  IssuedInvoice,
  MeResponse,
  Money,
  PaymentEntry,
  PaymentMilestone,
  PaymentsViews,
  ReceivedPayment,
  WeddingBill,
  WeddingBillList,
  WeddingPayments,
} from "@ampm/core";

import { ok, type Route } from "../../test/api";
import {
  budgetApi,
  FLOWERS,
  HALL,
  LINES,
  rupees,
} from "../wedding-budget/wedding-budget.test-utils";
import { HOTEL_ID, WEDDING_ID, type WeddingsApi } from "../weddings/weddings.test-utils";

/* Test helpers for a wedding's payments: three milestones, two bills, and the routes that answer for them. */

export const id = (last: string): string =>
  `018f0000-0000-7000-8000-0000000f${last.padStart(4, "0")}`;

const sum = (amounts: readonly Money[]): Money =>
  rupees(amounts.reduce((total, { minor }) => total + minor / 100, 0));

export const PAPER = { id: id("f1"), versionNumber: 1, addedAt: "2026-11-02T06:30:00.000Z" };

const entry = (last: string, amount: number, paidOn: string): PaymentEntry => ({
  id: id(last),
  amount: rupees(amount),
  paidOn,
  method: "bank_transfer",
  reference: `NEFT SAMPLE ${last}`,
  by: "Farah Finance",
});

export const FIRST_PAYMENT: ReceivedPayment = {
  ...entry("a1", 500_000, "2026-11-01"),
  refunds: [],
};
export const GIVEN_BACK: PaymentEntry = entry("a2", 50_000, "2026-11-03");
export const WITH_REFUND: ReceivedPayment = { ...FIRST_PAYMENT, refunds: [GIVEN_BACK] };

/** All of it came, before there was any invoice for it. */
export const HELD: PaymentMilestone = {
  id: id("1"),
  name: "To hold your dates",
  amount: rupees(500_000),
  dueDate: "2026-11-01",
  status: "paid",
  waiveReason: null,
  received: rupees(500_000),
  remindedAt: null,
  saidPaid: null,
  invoice: null,
  payments: [FIRST_PAYMENT],
};

export const INVOICE: IssuedInvoice = {
  id: id("91"),
  number: "SAMPLE/26-27/014",
  issueDate: "2026-11-02",
  dueDate: "2026-12-01",
  amount: rupees(1_000_000),
  status: "issued",
  sentAt: "2026-11-02T06:30:00.000Z",
  file: PAPER,
  cancelReason: null,
  internalNotes: "Agreed on the phone.",
};

/** Its invoice is with the family. */
export const ASKED: PaymentMilestone = {
  ...HELD,
  id: id("2"),
  name: "Before the invitations go",
  amount: rupees(1_000_000),
  dueDate: "2026-12-01",
  status: "invoiced",
  received: rupees(0),
  invoice: INVOICE,
  payments: [],
};

/** Nobody has said how much it is, or by when. */
export const REST: PaymentMilestone = {
  ...HELD,
  id: id("3"),
  name: "Once the last bill is in",
  amount: null,
  dueDate: null,
  status: "pending",
  received: rupees(0),
  payments: [],
};

/** One with an amount and a day that the family has not been asked for. */
export const PLANNED: PaymentMilestone = {
  ...REST,
  id: id("4"),
  name: "When the décor is agreed",
  amount: rupees(300_000),
  dueDate: "2027-01-10",
};

export const DRAFT_INVOICE: IssuedInvoice = {
  ...INVOICE,
  id: id("92"),
  number: "SAMPLE/26-27/015",
  dueDate: "2027-01-10",
  amount: rupees(300_000),
  status: "draft",
  sentAt: null,
  file: null,
  internalNotes: null,
};

export const MILESTONES = [HELD, ASKED, REST] as const;

export const paymentsOf = (
  milestones: readonly PaymentMilestone[],
  cancelled: WeddingPayments["cancelled"] = [],
): WeddingPayments => ({
  reference: "AMPM-2026-001",
  milestones: [...milestones],
  cancelled,
  totals: {
    asked: sum(milestones.flatMap(({ amount }) => (amount ? [amount] : []))),
    invoiced: sum(milestones.flatMap(({ invoice }) => (invoice?.sentAt ? [invoice.amount] : []))),
    received: sum(milestones.map(({ received }) => received)),
  },
});

/** Half of it is paid, and its day has passed. */
export const FLORIST_BILL: WeddingBill = {
  id: id("51"),
  party: "vendor",
  supplier: { hotelId: null, optionId: null, name: "Marigold Lane" },
  number: "ML-88",
  issueDate: "2026-10-20",
  dueDate: "2026-11-03",
  cost: rupees(120_000),
  status: "partially_paid",
  file: null,
  cancelReason: null,
  internalNotes: "They take a transfer only.",
  line: { id: FLOWERS.id, title: FLOWERS.title },
  paid: rupees(60_000),
  payments: [entry("b1", 60_000, "2026-10-30")],
};

export const PALACE_BILL: WeddingBill = {
  ...FLORIST_BILL,
  id: id("52"),
  party: "hotel",
  supplier: { hotelId: HOTEL_ID, optionId: null, name: "Raj Niwas Palace" },
  number: "RN-7",
  issueDate: "2026-11-02",
  dueDate: "2026-11-30",
  cost: rupees(300_000),
  status: "issued",
  file: PAPER,
  internalNotes: null,
  line: { id: HALL.id, title: HALL.title },
  paid: rupees(0),
  payments: [],
};

export const billsOf = (bills: readonly WeddingBill[]): WeddingBillList => ({
  items: [...bills],
  totals: { billed: sum(bills.map(({ cost }) => cost)), paid: sum(bills.map(({ paid }) => paid)) },
});

export const PAYMENTS = `/projects-admin/weddings/${WEDDING_ID}/payments`;
export const BILLS = `/projects-admin/weddings/${WEDDING_ID}/bills`;
export const milestoneAt = (milestone: PaymentMilestone): string =>
  `${PAYMENTS}/milestones/${milestone.id}`;
export const LINK_ANSWER = {
  url: "/documents/links/paper",
  expiresAt: "2026-11-06T06:45:00.000Z",
} as const;

interface PaymentAnswers {
  readonly milestones?: readonly PaymentMilestone[];
  readonly cancelled?: WeddingPayments["cancelled"];
  readonly bills?: readonly WeddingBill[];
  readonly lines?: readonly BudgetLineInternalView[];
  readonly routes?: Readonly<Record<string, Route>>;
}

/** Every address below one milestone, with what it answers. */
const milestoneRoutes = (
  milestone: PaymentMilestone,
  payments: Route,
): readonly [string, Route][] => {
  const { invoice, payments: received } = milestone;
  const steps = (at: string, names: readonly string[]) =>
    names.map((name): [string, Route] => [`${at}${name}`, payments]);
  const paper = `${PAYMENTS}/invoices/${invoice?.id}`;
  return [
    ...steps(milestoneAt(milestone), [
      "",
      "/waive",
      "/restore",
      "/remind",
      "/received",
      "/invoices",
    ]),
    ...(invoice ? steps(paper, ["", "/send", "/cancel", "/file"]) : []),
    [`${paper}/file/link`, () => ok(LINK_ANSWER)],
    ...received.flatMap(({ id: paymentId, refunds }) => [
      ...steps(`${PAYMENTS}/received/${paymentId}`, ["", "/refunds"]),
      ...refunds.flatMap((refund) => steps(`${PAYMENTS}/received/${refund.id}`, [""])),
    ]),
  ];
};

/** Every address below one invoice from a hotel or a vendor, with what it answers. */
const billRoutes = (bill: WeddingBill, bills: Route): readonly [string, Route][] => {
  const at = `${BILLS}/${bill.id}`;
  const paid = bill.payments.map((payment) => `/payments/${payment.id}`);
  return [
    ...["", "/cancel", "/payments", "/file", ...paid].map((step): [string, Route] => [
      `${at}${step}`,
      bills,
    ]),
    [`${at}/file/link`, () => ok(LINK_ANSWER)],
  ];
};

/** The API of a wedding with these payments, for someone. Every write answers with all of them as they were. */
export function paymentsApi(
  me: MeResponse,
  {
    milestones = MILESTONES,
    cancelled = [],
    bills = [FLORIST_BILL, PALACE_BILL],
    lines = LINES,
    routes = {},
  }: PaymentAnswers = {},
): WeddingsApi {
  const payments = () => ok(paymentsOf(milestones, cancelled));
  const ofBills = () => ok(billsOf(bills));
  return budgetApi(me, {
    lines,
    routes: {
      [PAYMENTS]: payments,
      [`${PAYMENTS}/milestones`]: payments,
      [BILLS]: ofBills,
      ...Object.fromEntries(
        milestones.flatMap((milestone) => milestoneRoutes(milestone, payments)),
      ),
      ...Object.fromEntries(bills.flatMap((bill) => billRoutes(bill, ofBills))),
      ...routes,
    },
  });
}

/* What is owed over every wedding. */

const ANANYA = { id: WEDDING_ID, name: "Ananya & Kabir", code: "AMPM-2026-001" };

export const LATE_PART: DueMilestone = {
  id: ASKED.id,
  wedding: ANANYA,
  name: ASKED.name,
  amount: rupees(1_000_000),
  dueDate: "2026-11-01",
  status: "invoiced",
  received: rupees(400_000),
  invoiceNumber: INVOICE.number,
  saidPaidAt: null,
};

export const LATE_BILL: DueBill = {
  id: FLORIST_BILL.id,
  wedding: ANANYA,
  party: "vendor",
  supplierName: "Marigold Lane",
  number: "ML-88",
  cost: rupees(120_000),
  dueDate: "2026-11-03",
  status: "partially_paid",
  paid: rupees(60_000),
};

export const NO_VIEWS: PaymentsViews = {
  late: { count: 0, owed: rupees(0) },
  soon: { count: 0, owed: rupees(0) },
  later: { count: 0, owed: rupees(0) },
  paid: 0,
};
