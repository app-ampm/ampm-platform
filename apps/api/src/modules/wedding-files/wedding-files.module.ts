import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { BudgetModule } from "../budget/budget.module.js";
import { DocumentsModule } from "../documents/documents.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { VendorProposalsModule } from "../vendor-proposals/vendor-proposals.module.js";
import { WeddingPaymentsModule } from "../wedding-payments/wedding-payments.module.js";
import { FamilyFilesController } from "./family-files.controller.js";
import { FamilyFiles } from "./family-files.service.js";
import { WeddingFileNotices } from "./wedding-file-notices.js";
import { WeddingFileWrites } from "./wedding-file-writes.service.js";
import { WeddingFilesController } from "./wedding-files.controller.js";
import { WeddingFiles } from "./wedding-files.service.js";
import { WeddingPapers } from "./wedding-papers.service.js";

/**
 * Module N, for a wedding — its files in one place (phase 2, D-339), behind the `weddings` feature switch. It owns no
 * table: a file kept with the wedding itself is the documents module's, under the wedding's own name, and those of its
 * contracts, invoices and vendors are found through the modules that keep them, each of which says who opens one.
 *
 * It stands on all of those, and nothing stands on it.
 */
@Module({
  imports: [
    PolicyModule,
    NotificationModule,
    DocumentsModule,
    ProjectsModule,
    BudgetModule,
    WeddingPaymentsModule,
    VendorProposalsModule,
  ],
  controllers: [WeddingFilesController, FamilyFilesController],
  providers: [
    WeddingsFeatureGuard,
    WeddingPapers,
    WeddingFiles,
    WeddingFileWrites,
    WeddingFileNotices,
    FamilyFiles,
  ],
})
export class WeddingFilesModule {}
