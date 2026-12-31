import { Module } from "@nestjs/common";

import { LegalConsentController } from "./legal-consent.controller.js";
import { LegalConsentRepository } from "./legal-consent.repository.js";
import { LegalConsentService } from "./legal-consent.service.js";
import {
  LegalDocumentsController,
  PublicLegalDocumentsController,
} from "./legal-documents/legal-documents.controller.js";
import { LegalDocumentsRepository } from "./legal-documents/legal-documents.repository.js";
import { LegalDocumentsService } from "./legal-documents/legal-documents.service.js";
import { MeController } from "./me.controller.js";
import { MeService } from "./me.service.js";
import { WelcomeController } from "./welcome.controller.js";
import { WelcomeRepository } from "./welcome.repository.js";

/** Module A: identity, access and administration. `/me`, the welcome (D-476), its legal consent (D-231) and the legal texts (D-242) first; users, roles and configurations follow. */
@Module({
  controllers: [
    MeController,
    WelcomeController,
    LegalConsentController,
    LegalDocumentsController,
    PublicLegalDocumentsController,
  ],
  providers: [
    MeService,
    WelcomeRepository,
    LegalConsentService,
    LegalConsentRepository,
    LegalDocumentsService,
    LegalDocumentsRepository,
  ],
})
export class AdminModule {}
