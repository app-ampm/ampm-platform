import { indiaDay, type BooksQuery, type BooksSummary } from "@ampm/core";

import type { Cell, Sheet } from "../../../common/workbook/workbook.js";
import { moneyToDecimalString, toInternalMoney } from "../../../common/money.js";
import { isoDay } from "../../../db/stored-times.js";
import { Prisma } from "../../../generated/prisma/client.js";
import type { BookedCost } from "../../budget/costs/cost-book.js";
import type { BookedPayment } from "../../crm/ledger/payment-book.js";
import type { BookedInvoice, PaidFor } from "../../wedding-payments/invoice-book.service.js";
import { inWords } from "../report-cells.js";

/*
 * AMPM's books as an accountant reads them (D-343): what they come to, then a sheet each for the invoices, the money that
 * moved and what was spent. Pure: rows in, sheets out. No bank account, contact or note has a column here.
 */

/** A payment, and what it was for. */
export interface PaymentEntry extends BookedPayment {
  readonly for: PaidFor | null;
}

export interface Books {
  readonly invoices: readonly BookedInvoice[];
  readonly payments: readonly PaymentEntry[];
  readonly costs: readonly BookedCost[];
}

const NOTHING = new Prisma.Decimal(0);

type Amounts = readonly Prisma.Decimal[];
const sumOf = (amounts: Amounts) => ({
  count: amounts.length,
  amount: toInternalMoney(amounts.reduce((sum, amount) => sum.plus(amount), NOTHING)),
});

/** What the books come to. A cancelled invoice is in its sheet and in no sum. */
export function sumsOf(days: BooksQuery, { invoices, payments, costs }: Books): BooksSummary {
  const standing = invoices.filter(({ status }) => status !== "cancelled");
  const totals = (isSent: boolean): Amounts =>
    standing
      .filter(({ direction }) => (direction === "issued_to_client") === isSent)
      .map(({ totalAmount }) => totalAmount);
  const moved = (way: BookedPayment["direction"]): Amounts =>
    payments.filter(({ direction }) => direction === way).map(({ amount }) => amount);
  return {
    ...days,
    sent: sumOf(totals(true)),
    received: sumOf(totals(false)),
    moneyIn: sumOf(moved("inbound")),
    moneyOut: sumOf(moved("outbound")),
    costs: sumOf(costs.map(({ amount }) => amount)),
    invoicedCosts: sumOf(
      costs.flatMap(({ invoiceId, amount }) => (invoiceId === null ? [] : [amount])),
    ),
  };
}

const rupees = (amount: Prisma.Decimal): Cell => ({ rupees: amount.toFixed(2) });
const day = (date: Date): Cell => ({ day: isoDay(date) });

const WEDDING = [
  { header: "Wedding code", width: 16 },
  { header: "Wedding", width: 28 },
] as const;

function totalsSheet(sums: BooksSummary): Sheet {
  const lines = [
    ["Invoices sent to clients", sums.sent],
    ["Invoices from hotels and vendors", sums.received],
    ["Money in", sums.moneyIn],
    ["Money out", sums.moneyOut],
    ["Costs", sums.costs],
    ["Costs that are on an invoice too", sums.invoicedCosts],
  ] as const;
  return {
    name: "Totals",
    columns: [
      { header: "What", width: 34 },
      { header: "How many", width: 11 },
      { header: "Amount (INR)", width: 18 },
      { header: "First day", width: 13 },
      { header: "Last day", width: 13 },
    ],
    rows: lines.map(([what, { count, amount }]) => [
      what,
      { count },
      { rupees: moneyToDecimalString(amount) },
      { day: sums.from },
      { day: sums.to },
    ]),
  };
}

const KINDS: Readonly<Record<BookedInvoice["direction"], string>> = {
  issued_to_client: "To a client",
  received_from_hotel: "From a hotel",
  received_from_vendor: "From a vendor",
};

function invoicesSheet(invoices: readonly BookedInvoice[]): Sheet {
  return {
    name: "Invoices",
    columns: [
      { header: "Date", width: 13 },
      { header: "Invoice", width: 20 },
      { header: "Kind", width: 15 },
      { header: "Who", width: 28 },
      { header: "What for", width: 30 },
      ...WEDDING,
      { header: "Due", width: 13 },
      { header: "Status", width: 15 },
      { header: "Amount (INR)", width: 18 },
      { header: "Paid to date (INR)", width: 20 },
      { header: "Left to pay (INR)", width: 20 },
    ],
    rows: invoices.map((invoice) => {
      const { totalAmount, paid, status, wedding } = invoice;
      const left = status === "cancelled" ? NOTHING : totalAmount.minus(paid);
      return [
        day(invoice.issueDate),
        invoice.invoiceNumber,
        KINDS[invoice.direction],
        invoice.who,
        invoice.what,
        wedding.code,
        wedding.name,
        day(invoice.dueDate),
        inWords(status),
        rupees(totalAmount),
        rupees(paid),
        rupees(left.isNegative() ? NOTHING : left),
      ];
    }),
  };
}

const PURPOSES: Readonly<Record<BookedPayment["purpose"], string>> = {
  subscription: "Plan",
  service_fee: "Service",
  milestone: "Client's payment",
  vendor_payment: "Paid to a vendor",
  hotel_payment: "Paid to a hotel",
  refund: "Given back to a client",
};

const METHODS: Readonly<Record<BookedPayment["method"], string>> = {
  gateway: "Online",
  bank_transfer: "Bank transfer",
  upi: "UPI",
  cheque: "Cheque",
  cash: "Cash",
};

function paymentsSheet(payments: readonly PaymentEntry[]): Sheet {
  return {
    name: "Payments",
    columns: [
      { header: "Date", width: 13 },
      { header: "Money in (INR)", width: 18 },
      { header: "Money out (INR)", width: 18 },
      { header: "Kind", width: 22 },
      { header: "Who", width: 28 },
      { header: "What for", width: 30 },
      { header: "Invoice", width: 20 },
      ...WEDDING,
      { header: "How", width: 15 },
      { header: "Reference", width: 28 },
    ],
    rows: payments.map((payment) => {
      const isIn = payment.direction === "inbound";
      return [
        { day: indiaDay(payment.paidAt) },
        isIn ? rupees(payment.amount) : null,
        isIn ? null : rupees(payment.amount),
        PURPOSES[payment.purpose],
        payment.for?.supplier ?? payment.account.name,
        payment.for?.what ?? payment.plan,
        payment.for?.invoiceNumber ?? null,
        payment.project?.code ?? null,
        payment.project?.name ?? null,
        METHODS[payment.method],
        payment.reference,
      ];
    }),
  };
}

function costsSheet(costs: readonly BookedCost[]): Sheet {
  return {
    name: "Costs",
    columns: [
      { header: "Date", width: 13 },
      { header: "Amount (INR)", width: 18 },
      { header: "What it was", width: 36 },
      { header: "Budget line", width: 28 },
      { header: "Category", width: 22 },
      ...WEDDING,
      // Filled in where the same money is on the Invoices sheet, so that nobody counts it twice.
      { header: "On invoice", width: 20 },
    ],
    rows: costs.map(({ incurredAt, amount, description, line, project, invoice }) => [
      day(incurredAt),
      rupees(amount),
      description,
      line.title,
      line.category.name,
      project.code,
      project.name,
      invoice?.invoiceNumber ?? null,
    ]),
  };
}

/** The books as the sheets of one workbook, with what they come to first. */
export const booksSheets = (sums: BooksSummary, books: Books): readonly Sheet[] => [
  totalsSheet(sums),
  invoicesSheet(books.invoices),
  paymentsSheet(books.payments),
  costsSheet(books.costs),
];
