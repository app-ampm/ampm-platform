import { Injectable } from "@nestjs/common";
import {
  BOOKS_ROWS_MOST,
  errors,
  type BooksFile,
  type BooksQuery,
  type BooksSummary,
} from "@ampm/core";
import { canTakeBooks } from "@ampm/policy";

import { workbookOf } from "../../../common/workbook/workbook.js";
import { AuditService } from "../../../policy/audit.service.js";
import { toPolicyPrincipal, type Principal } from "../../../policy/principal.types.js";
import { CostBook } from "../../budget/costs/cost-book.js";
import type { LedgerSubject } from "../../crm/ledger/wedding-ledger.js";
import { PaymentBook, type BookedPayment } from "../../crm/ledger/payment-book.js";
import { InvoiceBook } from "../../wedding-payments/invoice-book.service.js";
import { WHOLE_REPORT } from "../report-exports.service.js";
import { booksSheets, sumsOf, type Books, type PaymentEntry } from "./books-sheets.js";

/** One more than a sheet holds, to tell whether there are more. */
const ROWS_AND_ONE = BOOKS_ROWS_MOST + 1;

const idsOf = (payments: readonly BookedPayment[], subject: LedgerSubject): string[] =>
  payments.flatMap(({ relatedType, relatedId }) =>
    relatedType === subject && relatedId !== null ? [relatedId] : [],
  );

/**
 * AMPM's books over some days, for its accountant (architecture §10, D-343): every wedding's invoices and costs, and all
 * the money that moved, plans among it. RESTRICTED-FINANCE, so Finance and the Super Admin alone; each look at the sums
 * and each file is written down (§9).
 */
@Injectable()
export class BooksService {
  constructor(
    private readonly invoices: InvoiceBook,
    private readonly payments: PaymentBook,
    private readonly costs: CostBook,
    private readonly audit: AuditService,
  ) {}

  async summary(principal: Principal, days: BooksQuery): Promise<BooksSummary> {
    const books = await this.read(principal, days);
    await this.record("restricted_read", { filters: days, count: rowsIn(books) });
    return sumsOf(days, books);
  }

  async file(principal: Principal, days: BooksQuery): Promise<BooksFile> {
    const books = await this.read(principal, days);
    const rowCount = rowsIn(books);
    const bytes = await workbookOf(booksSheets(sumsOf(days, books), books));
    await this.record("export", { filters: days, rowCount });
    return {
      fileName: `ampm-books-${days.from}-to-${days.to}.xlsx`,
      workbook: bytes.toString("base64"),
      rowCount,
    };
  }

  private async read(principal: Principal, days: BooksQuery): Promise<Books> {
    if (!canTakeBooks(toPolicyPrincipal(principal))) throw errors.notFound();
    const [invoices, payments, costs] = await Promise.all([
      this.invoices.between(days, ROWS_AND_ONE),
      this.payments.between(days, ROWS_AND_ONE),
      this.costs.between(days, ROWS_AND_ONE),
    ]);
    // Half of the books would look like all of them.
    if ([invoices, payments, costs].some(({ length }) => length > BOOKS_ROWS_MOST)) {
      const message = "There is too much in these days for one file. Choose fewer.";
      throw errors.validation([{ path: "to", message }], message);
    }
    return { invoices, payments: await this.withSubjects(payments), costs };
  }

  private async withSubjects(payments: readonly BookedPayment[]): Promise<PaymentEntry[]> {
    const subjects = await this.invoices.named({
      payment_milestone: idsOf(payments, "payment_milestone"),
      invoice: idsOf(payments, "invoice"),
    });
    return payments.map((payment) => ({
      ...payment,
      for: subjects.get(payment.relatedId ?? "") ?? null,
    }));
  }

  private record(action: "restricted_read" | "export", said: object): Promise<void> {
    return this.audit.record({
      action,
      entityType: "report",
      entityId: WHOLE_REPORT,
      after: { report: "books", ...said },
      // The days and a count, and nothing of what is in the books.
      maskImages: false,
    });
  }
}

const rowsIn = ({ invoices, payments, costs }: Books): number =>
  invoices.length + payments.length + costs.length;
