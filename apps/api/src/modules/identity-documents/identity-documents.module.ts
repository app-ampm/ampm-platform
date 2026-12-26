import { Module } from "@nestjs/common";

import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import { PolicyModule } from "../../policy/policy.module.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { DocumentsModule } from "../documents/documents.module.js";
import { GuestsModule } from "../guests/guests.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { RoomsModule } from "../rooms/rooms.module.js";
import { GuestIdentity } from "./guest-identity.service.js";
import { IdentityCheckIns } from "./identity-check-ins.service.js";
import { IdentityDocumentsController } from "./identity-documents.controller.js";
import { IdentityDocumentsRepository } from "./identity-documents.repository.js";
import { IdentityDocuments } from "./identity-documents.service.js";
import { IdentityFiles } from "./identity-files.service.js";
import { IdentityNotices } from "./identity-notices.js";
import { IdentityOpenings } from "./identity-openings.service.js";
import { IdentityErasure } from "./identity-erasure.service.js";
import { IdentityRecord } from "./identity.record.js";
import { IdentityRetention } from "./identity.retention.js";

/**
 * Module J — what proves who a guest is (phase 3 slice 7a, D-392), behind the `guests` switch and, for each wedding, a
 * setting only the Super Admin turns on. It owns `identity_documents`, RESTRICTED-IDENTITY, and is the one module that
 * reads it. The pictures are the documents module's, which keeps them in the restricted store; who is checking in comes
 * from the rooms.
 */
@Module({
  imports: [
    PolicyModule,
    ConfigModule,
    NotificationModule,
    ProjectsModule,
    DocumentsModule,
    GuestsModule,
    RoomsModule,
  ],
  controllers: [IdentityDocumentsController],
  providers: [
    GuestsFeatureGuard,
    IdentityDocumentsRepository,
    IdentityCheckIns,
    IdentityFiles,
    IdentityDocuments,
    IdentityOpenings,
    IdentityNotices,
    GuestIdentity,
    IdentityErasure,
    IdentityRecord,
    IdentityRetention,
  ],
  // A guest's own page sends one too (D-393): the links module asks this, and never reads the table.
  exports: [GuestIdentity, IdentityRecord, IdentityRetention],
})
export class IdentityDocumentsModule {}
