import { Module } from "@nestjs/common";

import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { ApprovalsModule } from "../approvals/approvals.module.js";
import { ChangesModule } from "../changes/changes.module.js";
import { ConsultancyModule } from "../consultancy/consultancy.module.js";
import { DocumentsModule } from "../documents/documents.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { BudgetAgreedRepository } from "./budget-agreed.repository.js";
import { BudgetApprovalSubject } from "./budget-approval-subject.js";
import { BudgetApprovals } from "./budget-approvals.service.js";
import { BudgetCategoriesController } from "./budget-categories.controller.js";
import { BudgetCategoriesRepository } from "./budget-categories.repository.js";
import { BudgetCategoriesService } from "./budget-categories.service.js";
import { BudgetChanges } from "./budget-changes.service.js";
import { BudgetCorrectionsRepository } from "./budget-corrections.repository.js";
import { BudgetFamilyController } from "./budget-family.controller.js";
import { BudgetHistory } from "./budget-history.service.js";
import { BudgetImpact } from "./budget-impact.service.js";
import { BudgetLinesRepository } from "./budget-lines.repository.js";
import { BudgetLinesService } from "./budget-lines.service.js";
import { BudgetProposals } from "./budget-proposals.service.js";
import { BudgetReads } from "./budget-reads.service.js";
import { BudgetSharing } from "./budget-sharing.service.js";
import { BudgetStandingsRepository } from "./budget-standings.repository.js";
import { BudgetStandings } from "./budget-standings.service.js";
import { BudgetVendorLinesRepository } from "./budget-vendor-lines.repository.js";
import { BudgetVendorPrices } from "./budget-vendor-prices.service.js";
import { BudgetVersionsRepository } from "./budget-versions.repository.js";
import { BudgetWrites } from "./budget-writes.service.js";
import { BudgetController } from "./budget.controller.js";
import { ClientBudgetController } from "./client-budget.controller.js";
import { ClientBudgetService } from "./client-budget.service.js";
import { ClientContractsController } from "./contracts/client-contracts.controller.js";
import { ContractFiles } from "./contracts/contract-files.service.js";
import { ContractPapers } from "./contracts/contract-papers.service.js";
import { ContractLines } from "./contracts/contract-lines.service.js";
import { ContractMoves } from "./contracts/contract-moves.service.js";
import { ContractsRepository } from "./contracts/contracts.repository.js";
import { ContractsService } from "./contracts/contracts.service.js";
import { PaperSuppliers } from "./contracts/paper-suppliers.service.js";
import { SupplierContractsController } from "./contracts/supplier-contracts.controller.js";
import { VendorContracts } from "./contracts/vendor-contracts.service.js";
import { WeddingVendors } from "./contracts/wedding-vendors.js";
import { CostEntriesController } from "./costs/cost-entries.controller.js";
import { CostBook } from "./costs/cost-book.js";
import { CostEntriesRepository } from "./costs/cost-entries.repository.js";
import { CostEntries } from "./costs/cost-entries.service.js";
import { InvoiceCosts } from "./costs/invoice-costs.service.js";

/**
 * Module G — Budget and finance (phase 2, D-322): a wedding's budget line by line, behind the `weddings`
 * feature switch, with one answer for its family, one for the team and one for those who may know AMPM's
 * costs. It stands on the projects module, which answers whose wedding it is, and on approvals, where it
 * registers its lines as something a family says yes to. The hotels' proposals a family accepted come from the
 * consultancy module (D-323), which also marks an enquiry's "Contract signed" step when a contract with its
 * hotel is (D-324); the contracts' papers are kept by the documents module. None of them imports this one.
 * PrismaService and the audit kernel are @Global.
 */
@Module({
  imports: [
    ProjectsModule,
    ChangesModule,
    ApprovalsModule,
    ConsultancyModule,
    DocumentsModule,
    NotificationModule,
    ConfigModule,
  ],
  controllers: [
    BudgetCategoriesController,
    BudgetController,
    BudgetFamilyController,
    ClientBudgetController,
    ClientContractsController,
    SupplierContractsController,
    CostEntriesController,
  ],
  providers: [
    CostBook,
    WeddingsFeatureGuard,
    BudgetCategoriesRepository,
    BudgetCategoriesService,
    BudgetLinesRepository,
    BudgetVersionsRepository,
    BudgetWrites,
    BudgetReads,
    BudgetCorrectionsRepository,
    BudgetHistory,
    BudgetProposals,
    BudgetLinesService,
    BudgetSharing,
    BudgetApprovals,
    BudgetApprovalSubject,
    BudgetAgreedRepository,
    BudgetChanges,
    BudgetImpact,
    BudgetVendorLinesRepository,
    BudgetVendorPrices,
    ClientBudgetService,
    ContractsRepository,
    ContractsService,
    ContractLines,
    ContractMoves,
    ContractFiles,
    ContractPapers,
    WeddingVendors,
    PaperSuppliers,
    VendorContracts,
    CostEntriesRepository,
    CostEntries,
    InvoiceCosts,
    BudgetStandingsRepository,
    BudgetStandings,
  ],
  // A supplier's invoice writes its cost on a line of the budget (D-325), the family's statement prints the
  // budget as they read it (D-326), and a change they ask for is measured against it (D-327). The contracts say
  // whose agreements a large change of the wedding touches. A vendor's price the family says yes to goes on a line
  // (D-332). Who a paper is with is worked out once for contracts and invoices; and the module that joins the vendors
  // to them says who keeps the vendors, and asks what AMPM agreed with each (D-335). A wedding's files list the papers
  // of its contracts (D-339), and the reports add up its lines (D-342).
  exports: [
    InvoiceCosts,
    ClientBudgetService,
    BudgetImpact,
    BudgetVendorPrices,
    ContractsRepository,
    ContractPapers,
    ContractPapers,
    WeddingVendors,
    PaperSuppliers,
    VendorContracts,
    BudgetStandings,
    CostBook,
  ],
})
export class BudgetModule {}
