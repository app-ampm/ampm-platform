import { Module } from "@nestjs/common";

import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { ApprovalsModule } from "../approvals/approvals.module.js";
import { BudgetModule } from "../budget/budget.module.js";
import { ConsultancyModule } from "../consultancy/consultancy.module.js";
import { WeddingLedgerModule } from "../crm/ledger/wedding-ledger.module.js";
import { GuestsModule } from "../guests/guests.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { TasksModule } from "../tasks/tasks.module.js";
import { VendorDeliveryModule } from "../vendor-delivery/vendor-delivery.module.js";
import { VendorsModule } from "../vendors/vendors.module.js";
import { WeddingPaymentsModule } from "../wedding-payments/wedding-payments.module.js";
import { AnswerReports } from "./answer-reports.service.js";
import { BooksController } from "./books/books.controller.js";
import { BooksService } from "./books/books.service.js";
import { BudgetReports } from "./budget-reports.service.js";
import { GuestReportsController } from "./guest-reports.controller.js";
import { GuestReports } from "./guest-reports.service.js";
import { HotelRequestReports } from "./hotel-request-reports.service.js";
import { MarginReports } from "./margin-reports.service.js";
import { ProgressReports } from "./progress-reports.service.js";
import { ReportExportsController } from "./report-exports.controller.js";
import { ReportExports } from "./report-exports.service.js";
import { ReportWeddings } from "./report-weddings.service.js";
import { ReportsController } from "./reports.controller.js";
import { VendorReports } from "./vendor-reports.service.js";

/**
 * The reports over AMPM's weddings (TW-83, phase 2, D-342), behind the `weddings` switch: a leaf over the modules whose
 * records they count. It reads no table itself; each module answers for its own, on the weddings the report's right
 * reaches. AMPM's books for its accountant (D-343) are put together here the same way. PrismaService and the audit kernel
 * are @Global. The report on guests has the guests' switch as well (D-377).
 */
@Module({
  imports: [
    ConfigModule,
    ProjectsModule,
    TasksModule,
    ApprovalsModule,
    BudgetModule,
    WeddingPaymentsModule,
    WeddingLedgerModule,
    VendorsModule,
    VendorDeliveryModule,
    ConsultancyModule,
    GuestsModule,
  ],
  controllers: [
    ReportsController,
    ReportExportsController,
    GuestReportsController,
    BooksController,
  ],
  providers: [
    WeddingsFeatureGuard,
    GuestsFeatureGuard,
    ReportWeddings,
    ReportExports,
    ProgressReports,
    AnswerReports,
    BudgetReports,
    MarginReports,
    VendorReports,
    HotelRequestReports,
    GuestReports,
    BooksService,
  ],
})
export class ReportsModule {}
