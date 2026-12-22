import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { ConsultancyModule } from "../consultancy/consultancy.module.js";
import { ServiceAgreementsModule } from "../crm/service-agreements/service-agreements.module.js";
import { HotelsModule } from "../hotels/hotels.module.js";
import { WeddingAccountsRepository } from "./wedding-accounts.repository.js";
import { WeddingChecks } from "./wedding-checks.service.js";
import { WeddingCreate } from "./wedding-create.service.js";
import { WeddingProjectsController } from "./wedding-projects.controller.js";
import { WeddingProjectsRepository } from "./wedding-projects.repository.js";
import { WeddingProjectsService } from "./wedding-projects.service.js";
import { WeddingSetupService } from "./wedding-setup.service.js";
import { WeddingTeamRepository } from "./wedding-team.repository.js";
import { WeddingsFeatureGuard } from "./weddings-feature.guard.js";

/**
 * Module E — Wedding projects (phase 2, D-304), the parent of every wedding record, behind the `weddings`
 * feature switch. Creating a wedding links the client's saved hotels, enquiries and agreements through
 * the module that owns each (`SavedHotelLinks`, `EnquiryLinks`, `AgreementLinks`), never by writing their
 * tables. Those modules import nothing from this one. PrismaService, ConfigService and the audit kernel
 * are @Global; PolicyModule gives the staff who may lead a wedding.
 */
@Module({
  imports: [PolicyModule, HotelsModule, ConsultancyModule, ServiceAgreementsModule],
  controllers: [WeddingProjectsController],
  providers: [
    WeddingsFeatureGuard,
    WeddingProjectsService,
    WeddingProjectsRepository,
    WeddingCreate,
    WeddingSetupService,
    WeddingChecks,
    WeddingTeamRepository,
    WeddingAccountsRepository,
  ],
})
export class ProjectsModule {}
