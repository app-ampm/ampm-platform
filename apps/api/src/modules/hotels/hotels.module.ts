import { Module } from "@nestjs/common";

import { IdentityModule } from "../../identity/identity.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { DocumentsModule } from "../documents/documents.module.js";
import { MediaModule } from "../media/media.module.js";
import { WeddingAboutModule } from "../projects/wedding-about.module.js";
import { HotelDocumentsController } from "./hotel-documents.controller.js";
import { HotelDocumentsRepository } from "./hotel-documents.repository.js";
import { HotelDocumentsService } from "./hotel-documents.service.js";
import { HotelFormEmailGate } from "./hotel-form-email-gate.js";
import { HotelFreshnessService } from "./hotel-freshness.service.js";
import { HotelImportPlanSweepService } from "./hotel-import-plan-sweep.service.js";
import { ChildRowsImporter } from "./hotel-import.children.js";
import { HotelImportController } from "./hotel-import.controller.js";
import { HotelRowsImporter } from "./hotel-import.hotels.js";
import { HotelRowsWriter } from "./hotel-import.hotels-write.js";
import { RatesImporter } from "./hotel-import.rates.js";
import { RateRowsWriter } from "./hotel-import.rates-write.js";
import { HotelImportRepository } from "./hotel-import.repository.js";
import { HotelImportService } from "./hotel-import.service.js";
import { HotelInfoRequestContributorsRepository } from "./hotel-info-request-contributors.repository.js";
import { HotelIntakeContributorsController } from "./hotel-intake/hotel-intake-contributors.controller.js";
import { HotelIntakeContributorsRepository } from "./hotel-intake/hotel-intake-contributors.repository.js";
import { HotelIntakeContributorsService } from "./hotel-intake/hotel-intake-contributors.service.js";
import { HotelIntakeMaskRepository } from "./hotel-intake/hotel-intake-mask.repository.js";
import { HotelIntakeRetentionController } from "./hotel-intake/hotel-intake-retention.controller.js";
import { HotelIntakeRetentionRepository } from "./hotel-intake/hotel-intake-retention.repository.js";
import { HotelIntakeRetentionService } from "./hotel-intake/hotel-intake-retention.service.js";
import { HotelInfoRequestContributorsService } from "./hotel-info-request-contributors.service.js";
import { HotelInfoRequestCorrectionsRepository } from "./hotel-info-request-corrections.repository.js";
import { HotelInfoRequestCorrectionsService } from "./hotel-info-request-corrections.service.js";
import { HotelInfoRequestBulkService } from "./hotel-info-request-bulk.service.js";
import { HotelInfoRequestIssueService } from "./hotel-info-request-issue.service.js";
import { HotelInfoRequestRefreshController } from "./hotel-info-request-refresh.controller.js";
import { HotelInfoRequestRefreshRepository } from "./hotel-info-request-refresh.repository.js";
import { HotelInfoRequestReminderService } from "./hotel-info-request-reminder.service.js";
import { HotelInfoRequestJournal } from "./hotel-info-request-journal.js";
import { HotelInfoRequestMailer } from "./hotel-info-request-mailer.js";
import { HotelInfoRequestReader } from "./hotel-info-request-reader.js";
import { HotelInfoRequestReviewService } from "./hotel-info-request-review.service.js";
import { HotelInfoRequestRevoker } from "./hotel-info-request-revoker.js";
import { HotelInfoRequestSubmissionRepository } from "./hotel-info-request-submission.repository.js";
import { HotelInfoRequestSubmissionService } from "./hotel-info-request-submission.service.js";
import { HotelInfoRequestsController } from "./hotel-info-requests.controller.js";
import { HotelInfoRequestsRepository } from "./hotel-info-requests.repository.js";
import { HotelInfoRequestsService } from "./hotel-info-requests.service.js";
import { HotelRatesController } from "./hotel-rates.controller.js";
import { HotelRatesRepository } from "./hotel-rates.repository.js";
import { HotelRatesService } from "./hotel-rates.service.js";
import { HotelClientPreviewController } from "./hotel-client-preview.controller.js";
import { HotelClientPreviewRepository } from "./hotel-client-preview.repository.js";
import { HotelClientPreviewService } from "./hotel-client-preview.service.js";
import { HotelRateCardLifecycleController } from "./hotel-rate-card-lifecycle.controller.js";
import { HotelRateCardLifecycleRepository } from "./hotel-rate-card-lifecycle.repository.js";
import { HotelRateCardLifecycleService } from "./hotel-rate-card-lifecycle.service.js";
import { HotelVerificationQueueController } from "./hotel-verification-queue.controller.js";
import { HotelVerificationQueueRepository } from "./hotel-verification-queue.repository.js";
import { HotelVerificationQueueService } from "./hotel-verification-queue.service.js";
import { HotelReferenceConsentService } from "./hotel-reference-consent.service.js";
import { HotelReferencesController } from "./hotel-references.controller.js";
import { HotelReferencesRepository } from "./hotel-references.repository.js";
import { HotelReferencesService } from "./hotel-references.service.js";
import { HotelSubresourcesRepository } from "./hotel-subresources.repository.js";
import { HotelSubresourcesService } from "./hotel-subresources.service.js";
import { HotelDemoSetController } from "./hotel-demo-set.controller.js";
import { HotelDemoSetRepository } from "./hotel-demo-set.repository.js";
import { HotelDemoSetService } from "./hotel-demo-set.service.js";
import { HotelsAdminController } from "./hotels-admin.controller.js";
import { HotelsAdminRepository } from "./hotels-admin.repository.js";
import { HotelInfoRequestMergeController } from "./hotel-info-request-merge.controller.js";
import { MergeContactWriter } from "./hotel-info-request-merge.contact-write.js";
import { MergeHotelWriter } from "./hotel-info-request-merge.hotel-write.js";
import { HotelInfoRequestMergeRowsRepository } from "./hotel-info-request-merge-rows.repository.js";
import { MergeRowWriter } from "./hotel-info-request-merge.row-write.js";
import { HotelRowRetireRepository } from "./hotel-row-retire.repository.js";
import { HotelRowRetireService } from "./hotel-row-retire.service.js";
import { HotelRowsController } from "./hotel-rows.controller.js";
import { HotelInfoRequestMergeNotices } from "./hotel-info-request-merge.notices.js";
import { HotelInfoRequestMergePlanner } from "./hotel-info-request-merge-planner.js";
import { HotelInfoRequestMergeRepository } from "./hotel-info-request-merge.repository.js";
import { HotelInfoRequestMergeReviewService } from "./hotel-info-request-merge-review.service.js";
import { HotelInfoRequestMergeService } from "./hotel-info-request-merge.service.js";
import { HotelInfoRequestMergeWriter } from "./hotel-info-request-merge.writer.js";
import { HotelProfileChecker } from "./hotel-profile-check.js";
import { HotelsAdminService } from "./hotels-admin.service.js";
import { HotelsController } from "./hotels.controller.js";
import { HotelSearchIndex } from "./hotel-search-index.service.js";
import { HotelSearchRepository } from "./hotel-search.repository.js";
import { HotelsRepository } from "./hotels.repository.js";
import { HotelsService } from "./hotels.service.js";
import { SavedHotelLinks } from "./saved-hotel-links.service.js";
import { SavedHotelsStaffController } from "./saved-hotels-staff.controller.js";
import { SavedHotelsStaffRepository } from "./saved-hotels-staff.repository.js";
import { SavedHotelsStaffService } from "./saved-hotels-staff.service.js";
import { HotelFreshnessCounts } from "./hotel-freshness-counts.js";
import { PublicDestinationsController } from "./public-destinations.controller.js";
import { PublicDestinationsRepository } from "./public-destinations.repository.js";
import { PublicDestinationsService } from "./public-destinations.service.js";

/**
 * Module C — Hotel intelligence (docs/data-model.md §5). Client-facing discovery: browse/search the
 * hotel catalogue, read one hotel, save/remove a hotel on the account shortlist — all gated on the
 * client's `hotel_discovery` / `saved_hotels` entitlements and scoped by `hotelReach` (demo isolation,
 * A-28). PrismaService (DbModule), ENV/AppLogger (PlatformModule), JobQueue (JobsModule) and ConfigService
 * (ConfigModule) are @Global; NotificationModule is imported for the freshness job's hotel-team notice
 * (feature 9.2), and DocumentsModule (Module N) files a wedding reference's consent (GP-20) and a hotel's
 * documents library (D-187 §6). The hotel information requests (D-188) email hotels through it too, and register
 * the hotel form's kill switch on its send path. The principal with its resolved entitlements arrives on
 * the request context.
 *
 * One deliberate deviation from api.md ("a module never queries another module's tables"): the repository
 * resolves the caller's own account by reading the CRM table `account_contacts` directly (shortlist
 * ownership). This is a recorded MVP shortcut (D-063); the account-resolution rule is to move onto the
 * principal (or a shared accessor) when the next account-scoped feature lands, retiring the duplication
 * with PortalService.
 */
@Module({
  imports: [IdentityModule, NotificationModule, MediaModule, DocumentsModule, WeddingAboutModule],
  controllers: [
    PublicDestinationsController,
    HotelVerificationQueueController,
    HotelRateCardLifecycleController,
    HotelClientPreviewController,
    HotelsController,
    HotelsAdminController,
    HotelDemoSetController,
    HotelImportController,
    HotelRatesController,
    HotelReferencesController,
    HotelDocumentsController,
    HotelInfoRequestsController,
    HotelInfoRequestMergeController,
    HotelInfoRequestRefreshController,
    HotelIntakeContributorsController,
    HotelIntakeRetentionController,
    HotelRowsController,
    SavedHotelsStaffController,
  ],
  providers: [
    PublicDestinationsRepository,
    PublicDestinationsService,
    HotelDemoSetRepository,
    HotelDemoSetService,
    HotelIntakeContributorsRepository,
    HotelIntakeMaskRepository,
    HotelIntakeContributorsService,
    HotelIntakeRetentionRepository,
    HotelIntakeRetentionService,
    HotelsService,
    HotelsRepository,
    HotelSearchRepository,
    HotelSearchIndex,
    HotelsAdminService,
    HotelsAdminRepository,
    HotelFreshnessCounts,
    HotelProfileChecker,
    HotelImportService,
    HotelImportRepository,
    HotelImportPlanSweepService,
    HotelRowsImporter,
    HotelRowsWriter,
    ChildRowsImporter,
    RatesImporter,
    RateRowsWriter,
    HotelSubresourcesService,
    HotelSubresourcesRepository,
    HotelRatesService,
    HotelVerificationQueueService,
    HotelVerificationQueueRepository,
    HotelRateCardLifecycleService,
    HotelRateCardLifecycleRepository,
    HotelClientPreviewService,
    HotelClientPreviewRepository,
    HotelRatesRepository,
    HotelReferencesService,
    HotelReferenceConsentService,
    HotelReferencesRepository,
    HotelDocumentsService,
    HotelDocumentsRepository,
    HotelFreshnessService,
    HotelInfoRequestsRepository,
    HotelInfoRequestJournal,
    HotelInfoRequestReader,
    HotelInfoRequestMailer,
    HotelInfoRequestRevoker,
    HotelInfoRequestReviewService,
    HotelInfoRequestContributorsRepository,
    HotelInfoRequestContributorsService,
    HotelInfoRequestCorrectionsRepository,
    HotelInfoRequestCorrectionsService,
    HotelInfoRequestSubmissionRepository,
    HotelInfoRequestSubmissionService,
    HotelInfoRequestMergeRepository,
    HotelInfoRequestMergePlanner,
    HotelInfoRequestMergeReviewService,
    HotelInfoRequestMergeService,
    HotelInfoRequestMergeWriter,
    HotelInfoRequestMergeNotices,
    MergeHotelWriter,
    MergeContactWriter,
    MergeRowWriter,
    HotelRowRetireService,
    HotelRowRetireRepository,
    HotelInfoRequestMergeRowsRepository,
    HotelInfoRequestIssueService,
    HotelInfoRequestBulkService,
    HotelInfoRequestReminderService,
    HotelInfoRequestRefreshRepository,
    HotelInfoRequestsService,
    HotelFormEmailGate,
    SavedHotelsStaffService,
    SavedHotelsStaffRepository,
    SavedHotelLinks,
  ],
  // ConsultancyModule (Module D, feature 10.1) injects HotelsService for the enquiry reach check; the
  // hotel form's module (D-189) writes its requests' events through the journal, and moves a submitted
  // request as the System through the requests' conditional write (D-190 §3), and reads which photos are
  // still showable when a hotel withdraws its 7.5 (plan §9.3).
  exports: [
    HotelsService,
    // The staff dashboard's stale-rates card (D-233).
    HotelFreshnessCounts,
    HotelInfoRequestJournal,
    HotelInfoRequestsRepository,
    HotelInfoRequestMergeRowsRepository,
    // A new wedding takes the client's saved hotels with it (D-304).
    SavedHotelLinks,
  ],
})
export class HotelsModule {}
