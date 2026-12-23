import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { ApprovalsModule } from "../approvals/approvals.module.js";
import { BudgetModule } from "../budget/budget.module.js";
import { DocumentsModule } from "../documents/documents.module.js";
import { MediaModule } from "../media/media.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { VendorsModule } from "../vendors/vendors.module.js";
import { ClientVendorProposalsController } from "./client-vendor-proposals.controller.js";
import { ClientVendorProposals } from "./client-vendor-proposals.service.js";
import { VendorQuoteFiles } from "./quotes/vendor-quote-files.service.js";
import { VendorQuotesController } from "./quotes/vendor-quotes.controller.js";
import { VendorQuotesRepository } from "./quotes/vendor-quotes.repository.js";
import { VendorQuotes } from "./quotes/vendor-quotes.service.js";
import { VendorWeddingQuotesController } from "./quotes/vendor-wedding-quotes.controller.js";
import { VendorPapers } from "./vendor-papers.service.js";
import { VendorProposalApprovalSubject } from "./vendor-proposal-approval-subject.js";
import { VendorProposalFiles } from "./vendor-proposal-files.service.js";
import { VendorProposalSharing } from "./vendor-proposal-sharing.service.js";
import { VendorProposalYes } from "./vendor-proposal-yes.service.js";
import { VendorProposalsController } from "./vendor-proposals.controller.js";
import { VendorProposalsRepository } from "./vendor-proposals.repository.js";
import { VendorProposals } from "./vendor-proposals.service.js";

/**
 * Module H — what a wedding's vendors cost (phase 2, D-332), behind the `weddings` feature switch. `quotes/` is what
 * vendors ask AMPM, which no client ever reads; the rest is what AMPM offers the family, version by version, and what
 * their yes does.
 *
 * It stands on the vendors module, whose options these are for, and on the budget module, which keeps the line a
 * price goes on; neither knows of it. It registers itself with approvals, and with what ends when a vendor does.
 */
@Module({
  imports: [
    PolicyModule,
    ConfigModule,
    DocumentsModule,
    MediaModule,
    ProjectsModule,
    ApprovalsModule,
    BudgetModule,
    VendorsModule,
  ],
  controllers: [
    VendorQuotesController,
    VendorWeddingQuotesController,
    VendorProposalsController,
    ClientVendorProposalsController,
  ],
  providers: [
    WeddingsFeatureGuard,
    VendorQuotesRepository,
    VendorQuotes,
    VendorQuoteFiles,
    VendorProposalsRepository,
    VendorProposals,
    VendorProposalFiles,
    VendorProposalSharing,
    VendorProposalYes,
    VendorProposalApprovalSubject,
    ClientVendorProposals,
    VendorPapers,
  ],
  // For the list of a wedding's files (D-339).
  exports: [VendorPapers],
})
export class VendorProposalsModule {}
