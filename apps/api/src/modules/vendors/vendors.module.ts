import { Module } from "@nestjs/common";

import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { PolicyModule } from "../../policy/policy.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { CommentsModule } from "../comments/comments.module.js";
import { DocumentsModule } from "../documents/documents.module.js";
import { FunctionsModule } from "../functions/functions.module.js";
import { MediaModule } from "../media/media.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { ClientVendorOptionsController } from "./options/client-vendor-options.controller.js";
import { ClientVendorOptionsService } from "./options/client-vendor-options.service.js";
import { ChosenVendors } from "./options/chosen-vendors.service.js";
import { OptionWrites } from "./options/option-writes.service.js";
import { VendorAnswersOnBehalf } from "./options/vendor-answers-on-behalf.service.js";
import { UnconfirmedVendorsRepository } from "./options/unconfirmed-vendors.repository.js";
import { UnconfirmedVendors } from "./options/unconfirmed-vendors.service.js";
import { VendorAnswersController } from "./options/vendor-answers.controller.js";
import { VendorAnswers } from "./options/vendor-answers.service.js";
import { VendorContactSharingController } from "./options/vendor-contact-sharing.controller.js";
import { VendorContactSharing } from "./options/vendor-contact-sharing.service.js";
import { VendorConversationsController } from "./options/vendor-conversations.controller.js";
import { VendorConversations } from "./options/vendor-conversations.service.js";
import { VendorOptionChecks } from "./options/vendor-option-checks.service.js";
import { VendorOptionDaysReads } from "./options/vendor-option-days.service.js";
import { VendorOptionEndings } from "./options/vendor-option-endings.js";
import { VendorOptionNotices } from "./options/vendor-option-notices.js";
import { VendorOptionsReads } from "./options/vendor-options-reads.service.js";
import { VendorOptionsController } from "./options/vendor-options.controller.js";
import { VendorOptionsRepository } from "./options/vendor-options.repository.js";
import { VendorOptionsService } from "./options/vendor-options.service.js";
import { VendorPicksRepository } from "./options/vendor-picks.repository.js";
import { VendorReminders } from "./options/vendor-reminders.service.js";
import { VendorStandingsRepository } from "./options/vendor-standings.repository.js";
import { VendorAvailabilityReads } from "./vendor-availability-reads.service.js";
import { VendorAvailabilityController } from "./vendor-availability.controller.js";
import { VendorAvailabilityRepository } from "./vendor-availability.repository.js";
import { VendorAvailabilityService } from "./vendor-availability.service.js";
import { VendorBankPapers } from "./vendor-bank-details.service.js";
import { VendorCategoriesController } from "./vendor-categories.controller.js";
import { VendorCategoriesRepository } from "./vendor-categories.repository.js";
import { VendorCategoriesService } from "./vendor-categories.service.js";
import { VendorPortfolioController } from "./vendor-portfolio.controller.js";
import { VendorPortfolio } from "./vendor-portfolio.service.js";
import { VendorPrivateController } from "./vendor-private.controller.js";
import { VendorPrivateRepository } from "./vendor-private.repository.js";
import { VendorPrivate } from "./vendor-private.service.js";
import { VendorStatusRepository } from "./vendor-status.repository.js";
import { VendorStatusChanges } from "./vendor-status.service.js";
import { VendorsController } from "./vendors.controller.js";
import { VendorsRepository } from "./vendors.repository.js";
import { VendorsService } from "./vendors.service.js";

/**
 * Module H — Vendors (phase 2, D-328): who AMPM buys from for a wedding, what each of them does, and when it is
 * free, behind the `weddings` feature switch. A vendor's contact, its rating and notes, and its bank details are
 * each a route, a permission and a model of their own (AC-08.5). The documents module keeps the bank paper, and
 * the media module the pictures of its work.
 *
 * `options/` is the vendors of a wedding (D-330): AMPM offers some, sends them, and the family answers. It stands on
 * the projects module, which answers whose wedding it is, and on the functions module for the day; neither imports
 * this one. What is said about each with the family is kept by the comments module (D-333). Which vendors a wedding goes ahead with is said to `change-reviews` (D-327).
 * PrismaService and the audit kernel are @Global.
 */
@Module({
  imports: [
    PolicyModule,
    CommentsModule,
    DocumentsModule,
    MediaModule,
    ConfigModule,
    NotificationModule,
    ProjectsModule,
    FunctionsModule,
  ],
  controllers: [
    VendorCategoriesController,
    VendorsController,
    VendorPrivateController,
    VendorAvailabilityController,
    VendorPortfolioController,
    VendorOptionsController,
    VendorAnswersController,
    VendorConversationsController,
    VendorContactSharingController,
    ClientVendorOptionsController,
  ],
  providers: [
    WeddingsFeatureGuard,
    VendorCategoriesRepository,
    VendorCategoriesService,
    VendorsRepository,
    VendorsService,
    VendorStatusRepository,
    VendorStatusChanges,
    VendorPortfolio,
    VendorPrivateRepository,
    VendorPrivate,
    VendorBankPapers,
    VendorAvailabilityRepository,
    VendorAvailabilityReads,
    VendorAvailabilityService,
    VendorOptionsRepository,
    ChosenVendors,
    OptionWrites,
    VendorOptionChecks,
    VendorOptionDaysReads,
    VendorOptionsReads,
    VendorOptionsService,
    VendorPicksRepository,
    VendorOptionEndings,
    VendorOptionNotices,
    VendorAnswers,
    VendorAnswersOnBehalf,
    VendorConversations,
    VendorContactSharing,
    VendorReminders,
    UnconfirmedVendorsRepository,
    UnconfirmedVendors,
    VendorStandingsRepository,
    ClientVendorOptionsService,
  ],
  // The proposals for a vendor's work stand on its option, end with it, and answer it when the family says yes (D-332).
  // What it brings, and the papers AMPM has with it, are kept above this module too (D-335).
  exports: [
    VendorOptionsRepository,
    // Whom an act, a thing or a moment of the day may stand for (phase 4).
    ChosenVendors,
    VendorOptionsReads,
    OptionWrites,
    VendorOptionChecks,
    VendorOptionEndings,
    VendorOptionNotices,
    VendorsRepository,
    // The team's home and a wedding's own page say which work nobody has signed for (D-340).
    UnconfirmedVendors,
    // The report on vendors starts from who is on each wedding (D-342).
    VendorStandingsRepository,
  ],
})
export class VendorsModule {}
