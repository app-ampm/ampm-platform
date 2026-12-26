import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { ApprovalsModule } from "../approvals/approvals.module.js";
import { ChangesModule } from "../changes/changes.module.js";
import { ConsultancyModule } from "../consultancy/consultancy.module.js";
import { CrmModule } from "../crm/crm.module.js";
import { ServiceAgreementsModule } from "../crm/service-agreements/service-agreements.module.js";
import { HotelsModule } from "../hotels/hotels.module.js";
import { ClientRecords } from "./client-records.service.js";
import { ClientWeddingsController } from "./client-weddings.controller.js";
import { ClientWeddingsService } from "./client-weddings.service.js";
import { PastWeddingsController } from "./past-weddings.controller.js";
import { LaterRecordsController } from "./later-records.controller.js";
import { LaterRecords } from "./later-records.service.js";
import { TeamReaders } from "./team-readers.service.js";
import { WeddingsNearby } from "./weddings-nearby.repository.js";
import { WeddingAboutModule } from "./wedding-about.module.js";
import { WeddingArchivesRepository } from "./wedding-archives.repository.js";
import { WeddingArchives } from "./wedding-archives.service.js";
import { WeddingAccountsRepository } from "./wedding-accounts.repository.js";
import { WeddingChecks } from "./wedding-checks.service.js";
import { WeddingCreate } from "./wedding-create.service.js";
import { WeddingFamilyRepository } from "./wedding-family.repository.js";
import { WeddingFamilyService } from "./wedding-family.service.js";
import { WeddingHotelsRepository } from "./wedding-hotels.repository.js";
import { WeddingHotelsService } from "./wedding-hotels.service.js";
import { WeddingNotices } from "./wedding-notices.js";
import { WeddingPeopleController } from "./wedding-people.controller.js";
import { WeddingPlacesController } from "./wedding-places.controller.js";
import { WeddingPlacesService } from "./wedding-places.service.js";
import { WeddingProjectsController } from "./wedding-projects.controller.js";
import { WeddingListsRepository } from "./wedding-lists.repository.js";
import { WeddingProjectsRepository } from "./wedding-projects.repository.js";
import { WeddingProjectsService } from "./wedding-projects.service.js";
import { WeddingHands } from "./wedding-hands.service.js";
import { WeddingRecords } from "./wedding-records.service.js";
import { WeddingSetupService } from "./wedding-setup.service.js";
import { WeddingStatusService } from "./wedding-status.service.js";
import { WeddingTeamRepository } from "./wedding-team.repository.js";
import { WeddingTeamService } from "./wedding-team.service.js";
import { WeddingVenuesRepository } from "./wedding-venues.repository.js";
import { WeddingVenuesService } from "./wedding-venues.service.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";

/**
 * Module E — Wedding projects (phase 2, D-304), the parent of every wedding record, behind the `weddings`
 * feature switch. Creating a wedding links the client's saved hotels, enquiries and agreements through
 * the module that owns each (`SavedHotelLinks`, `EnquiryLinks`, `AgreementLinks`), never by writing their
 * tables; the family's representatives get their sign-in from the client's module the same way
 * (`ClientSignIns`, D-309). Those modules import nothing from this one but the
 * leaf that says which wedding a new record joins (`WeddingAboutModule`, D-347); the functions module stands on it,
 * through `WeddingRecords` and `ClientWeddingsService`, and live chat asks `WeddingAbout` which wedding a new
 * conversation is about (D-315). PrismaService, ConfigService and the audit kernel
 * are @Global; ApprovalsModule says whether its key approvals are in, before it gets ready (D-318); PolicyModule gives the staff who may lead a wedding, NotificationModule tells the one who does.
 * New days and a new main hotel are noted as large changes (`LargeChanges`, D-327).
 */
@Module({
  imports: [
    PolicyModule,
    ChangesModule,
    NotificationModule,
    ApprovalsModule,
    HotelsModule,
    ConsultancyModule,
    CrmModule,
    ServiceAgreementsModule,
    WeddingAboutModule,
  ],
  controllers: [
    WeddingProjectsController,
    WeddingPeopleController,
    WeddingPlacesController,
    LaterRecordsController,
    ClientWeddingsController,
    PastWeddingsController,
  ],
  providers: [
    WeddingsFeatureGuard,
    WeddingDayGuard,
    TeamReaders,
    WeddingProjectsService,
    WeddingProjectsRepository,
    WeddingListsRepository,
    WeddingStatusService,
    ClientWeddingsService,
    ClientRecords,
    LaterRecords,
    WeddingCreate,
    WeddingSetupService,
    WeddingChecks,
    WeddingNotices,
    WeddingTeamRepository,
    WeddingTeamService,
    WeddingFamilyRepository,
    WeddingFamilyService,
    WeddingAccountsRepository,
    WeddingArchivesRepository,
    WeddingArchives,
    WeddingRecords,
    WeddingsNearby,
    WeddingHands,
    WeddingPlacesService,
    WeddingHotelsRepository,
    WeddingHotelsService,
    WeddingVenuesRepository,
    WeddingVenuesService,
  ],
  exports: [
    ClientWeddingsService,
    WeddingArchives,
    WeddingHands,
    WeddingRecords,
    WeddingsNearby,
    WeddingStatusService,
    TeamReaders,
    WeddingAboutModule,
  ],
})
export class ProjectsModule {}
