import { Module } from "@nestjs/common";

import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { BudgetModule } from "../budget/budget.module.js";
import { WeddingLedgerModule } from "../crm/ledger/wedding-ledger.module.js";
import { DocumentsModule } from "../documents/documents.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { BillFiles } from "./bill-files.service.js";
import { BillPayments } from "./bill-payments.service.js";
import { BillsController } from "./bills.controller.js";
import { BillsService } from "./bills.service.js";
import { FamilyPaymentsController } from "./family-payments.controller.js";
import { FamilyPaymentsService } from "./family-payments.service.js";
import { FamilyReminder } from "./family-reminder.service.js";
import { FamilySaysPaid } from "./family-says-paid.service.js";
import { InvoiceBookRepository } from "./invoice-book.repository.js";
import { InvoiceBook } from "./invoice-book.service.js";
import { InvoiceFiles } from "./invoice-files.service.js";
import { InvoicesRepository } from "./invoices.repository.js";
import { InvoicePapers } from "./invoice-papers.service.js";
import { IssuedInvoicesController } from "./issued-invoices.controller.js";
import { IssuedInvoices } from "./issued-invoices.service.js";
import { LatePaymentReads } from "./late-payments.service.js";
import { MilestonePayments } from "./milestone-payments.service.js";
import { MilestoneStanding } from "./milestone-standing.service.js";
import { MilestonesController } from "./milestones.controller.js";
import { MilestonesRepository } from "./milestones.repository.js";
import { MilestonesService } from "./milestones.service.js";
import { OwedListsController } from "./owed-lists.controller.js";
import { OwedLists } from "./owed-lists.service.js";
import { OwedRepository } from "./owed.repository.js";
import { PaymentDays } from "./payment-days.service.js";
import { PaymentNotices } from "./payment-notices.js";
import { PaymentReads } from "./payment-reads.service.js";
import { PaymentReminders } from "./payment-reminders.service.js";
import { PaymentStandings } from "./payment-standings.service.js";
import { PaymentWrites } from "./payment-writes.service.js";
import { VendorBills } from "./vendor-bills.service.js";
import { BudgetStatements } from "./statement/budget-statements.service.js";
import { ClosingStatements } from "./statement/closing-statements.service.js";
import { WeddingMoneyReads } from "./wedding-money.service.js";

/**
 * Module G — Budget and finance, its second half (phase 2, D-325): the milestones a wedding's client pays in, the
 * invoices on both sides, and the reminders, behind the `weddings` feature switch. It owns `payment_milestones` and
 * `invoices`. The money itself is in the CRM's payments ledger, which it reaches through `WeddingLedger` alone; a
 * supplier's invoice writes its cost on a line of the budget through that module; and the PDFs are kept by the
 * documents module, the statement a family downloads among them (D-326). None of them imports this one. PrismaService, the job queue and the audit kernel are @Global.
 */
@Module({
  imports: [
    ProjectsModule,
    BudgetModule,
    WeddingLedgerModule,
    DocumentsModule,
    NotificationModule,
    ConfigModule,
  ],
  controllers: [
    MilestonesController,
    IssuedInvoicesController,
    BillsController,
    OwedListsController,
    FamilyPaymentsController,
  ],
  providers: [
    InvoiceBookRepository,
    InvoiceBook,
    WeddingsFeatureGuard,
    MilestonesRepository,
    InvoicesRepository,
    OwedRepository,
    PaymentWrites,
    PaymentReads,
    PaymentNotices,
    MilestoneStanding,
    MilestonesService,
    IssuedInvoices,
    InvoiceFiles,
    InvoicePapers,
    MilestonePayments,
    FamilyReminder,
    PaymentReminders,
    BillsService,
    BillFiles,
    BillPayments,
    VendorBills,
    OwedLists,
    LatePaymentReads,
    PaymentDays,
    PaymentStandings,
    FamilyPaymentsService,
    FamilySaysPaid,
    BudgetStatements,
    ClosingStatements,
    WeddingMoneyReads,
  ],
  // What a family has still to pay is looked at again when its wedding changes (D-327), and a vendor's page says what
  // AMPM paid it (D-335). A wedding's files list its invoices (D-339).
  // The team's home and a wedding's own page say what was not paid in time (D-340), and the team's calendar when
  // each payment is due (D-341). The reports say what the families have paid (D-342). The final account adds all of it up,
  // and opens the statement a family gets of it (D-426).
  exports: [
    MilestonesRepository,
    VendorBills,
    InvoicePapers,
    LatePaymentReads,
    PaymentDays,
    PaymentStandings,
    InvoiceBook,
    ClosingStatements,
    WeddingMoneyReads,
  ],
})
export class WeddingPaymentsModule {}
