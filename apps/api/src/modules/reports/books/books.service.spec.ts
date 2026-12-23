import { BOOKS_ROWS_MOST } from "@ampm/core";
import { describe, expect, it, vi } from "vitest";

import { readWorkbook } from "../../../common/workbook/testing/read-workbook.js";
import { storedDay } from "../../../db/stored-times.js";
import { Prisma } from "../../../generated/prisma/client.js";
import type { AuditService } from "../../../policy/audit.service.js";
import { staffPrincipal } from "../../../policy/testing/staff-principal.js";
import type { BookedCost, CostBook } from "../../budget/costs/cost-book.js";
import type { BookedPayment, PaymentBook } from "../../crm/ledger/payment-book.js";
import type { BookedInvoice, InvoiceBook } from "../../wedding-payments/invoice-book.service.js";
import { BooksService } from "./books.service.js";

const DAYS = { from: "2026-04-01", to: "2027-03-31" };
const rupees = (amount: string) => new Prisma.Decimal(amount);
const wedding = { code: "W-7", name: "Rhea & Aarav" };

const invoice = (extra: Partial<BookedInvoice>): BookedInvoice => ({
  direction: "issued_to_client",
  invoiceNumber: "INV-1",
  issueDate: storedDay("2026-05-02"),
  dueDate: storedDay("2026-05-12"),
  totalAmount: rupees("1000.10"),
  status: "partially_paid",
  wedding,
  who: "Sharma family",
  what: "To hold your dates",
  paid: rupees("400.05"),
  ...extra,
});
const payment: BookedPayment = {
  id: "p1",
  direction: "inbound",
  purpose: "subscription",
  amount: rupees("50000"),
  method: "gateway",
  reference: "pay_1",
  relatedType: "subscription",
  relatedId: "s1",
  paidAt: new Date("2026-05-01T20:00:00.000Z"),
  plan: "Complete",
  account: { name: "Sharma family" },
  project: null,
};
const cost: BookedCost = {
  description: "Marigolds",
  amount: rupees("0.10"),
  incurredAt: storedDay("2026-05-03"),
  invoiceId: null,
  invoice: null,
  line: { title: "Flowers", category: { name: "Decor" } },
  project: wedding,
};

function start(
  rows: { invoices?: BookedInvoice[]; payments?: BookedPayment[]; costs?: BookedCost[] } = {},
) {
  const record = vi.fn<AuditService["record"]>(() => Promise.resolve());
  const invoices: Pick<InvoiceBook, "between" | "named"> = {
    between: () => Promise.resolve(rows.invoices ?? []),
    named: () => Promise.resolve(new Map()),
  };
  const payments: Pick<PaymentBook, "between"> = {
    between: () => Promise.resolve(rows.payments ?? []),
  };
  const costs: Pick<CostBook, "between"> = { between: () => Promise.resolve(rows.costs ?? []) };
  const audit: Pick<AuditService, "record"> = { record };
  const books = new BooksService(
    invoices as InvoiceBook,
    payments as PaymentBook,
    costs as CostBook,
    audit as AuditService,
  );
  return { books, record };
}

const FINANCE = staffPrincipal(["FA"]);

describe("BooksService (D-343)", () => {
  it("adds up what stands to the paisa, and leaves a cancelled invoice out of the sums alone", async () => {
    const { books } = start({
      invoices: [
        invoice({}),
        invoice({ invoiceNumber: "INV-0", status: "cancelled", paid: rupees("0") }),
        invoice({
          direction: "received_from_hotel",
          who: "Lake House",
          totalAmount: rupees("0.2"),
        }),
      ],
      costs: [cost, cost, { ...cost, invoiceId: "i1", invoice: { invoiceNumber: "LH-9" } }],
    });
    const sums = await books.summary(FINANCE, DAYS);
    expect(sums).toMatchObject({
      sent: { count: 1, amount: { minor: 100_010 } },
      received: { count: 1, amount: { minor: 20 } },
      costs: { count: 3, amount: { minor: 30 } },
      invoicedCosts: { count: 1, amount: { minor: 10 } },
      moneyIn: { count: 0, amount: { minor: 0 } },
    });
    const { workbook, rowCount } = await books.file(FINANCE, DAYS);
    expect(rowCount).toBe(6);
    const [, invoices] = await readWorkbook(Buffer.from(workbook, "base64"));
    expect(invoices?.rows).toMatchObject([
      { Status: "Partially paid", "Paid to date (INR)": "400.05", "Left to pay (INR)": "600.05" },
      { Status: "Cancelled", "Amount (INR)": "1000.10", "Left to pay (INR)": "0.00" },
      { Kind: "From a hotel", Who: "Lake House" },
    ]);
  });

  it("puts a payment on its day in India, with the plan it bought and no wedding", async () => {
    const { workbook, fileName } = await start({ payments: [payment] }).books.file(FINANCE, DAYS);
    expect(fileName).toBe("ampm-books-2026-04-01-to-2027-03-31.xlsx");
    const sheets = await readWorkbook(Buffer.from(workbook, "base64"));
    expect(sheets.map(({ name }) => name)).toEqual(["Totals", "Invoices", "Payments", "Costs"]);
    expect(sheets[2]?.rows).toEqual([
      {
        Date: "2026-05-02",
        "Money in (INR)": "50000.00",
        Kind: "Plan",
        Who: "Sharma family",
        "What for": "Complete",
        How: "Online",
        Reference: "pay_1",
      },
    ]);
  });

  it("refuses more than a sheet holds, and never hands over a part of the books", async () => {
    const costs = Array.from({ length: BOOKS_ROWS_MOST + 1 }, () => cost);
    const { books, record } = start({ costs });
    for (const asked of [books.summary(FINANCE, DAYS), books.file(FINANCE, DAYS)]) {
      await expect(asked).rejects.toMatchObject({ code: "validation_failed" });
    }
    expect(record).not.toHaveBeenCalled();
  });

  it("is not there for a role AMPM made itself, whatever right it carries", async () => {
    const keys = ["reports.budget_internal.export:all", "crm.payments.read:all"];
    const { books, record } = start({ costs: [cost] });
    const asked = books.file(staffPrincipal([], keys), DAYS);
    await expect(asked).rejects.toMatchObject({ code: "not_found" });
    expect(record).not.toHaveBeenCalled();
  });
});
