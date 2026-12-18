import { Module } from "@nestjs/common";

import { LegalConsentController } from "./legal-consent.controller.js";
import { LegalConsentRepository } from "./legal-consent.repository.js";
import { LegalConsentService } from "./legal-consent.service.js";
import { MeController } from "./me.controller.js";
import { MeService } from "./me.service.js";

/** Module A: identity, access and administration. `/me` and its legal consent (D-231) first; users, roles and configurations follow. */
@Module({
  controllers: [MeController, LegalConsentController],
  providers: [MeService, LegalConsentService, LegalConsentRepository],
})
export class AdminModule {}
