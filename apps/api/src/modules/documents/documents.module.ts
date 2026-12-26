import { Module } from "@nestjs/common";

import { DocumentsAdminController } from "./admin/documents-admin.controller.js";
import { DocumentsAdminRepository } from "./admin/documents-admin.repository.js";
import { DocumentsAdminService } from "./admin/documents-admin.service.js";
import { DocumentIntakePurgeService } from "./document-intake-purge.service.js";
import { DocumentReads } from "./document-reads.service.js";
import { DocumentVersionsService } from "./document-versions.service.js";
import { DocumentsController } from "./documents.controller.js";
import { DocumentsRepository } from "./documents.repository.js";
import { DocumentsService } from "./documents.service.js";
import { GuestListFiles } from "./guest-list-files.service.js";
import { SealedFiles } from "./sealed-files.service.js";

/**
 * Module N — documents (data-model §16, D-132). Owns `documents` and `document_access_links`: stores a
 * file for an owning record and serves it only through a minted, expiring link. Exports the services so
 * an owning module (Module D's booking milestones first) attaches files through them, never by querying
 * these tables (architecture §5, a downward D→N dependency); an owner that keeps a library of versions
 * (a hotel's documents, D-187 §6) lists and removes them through DocumentVersionsService; a hotel
 * information request's own documents are purged on an approved retention clean-up through
 * DocumentIntakePurgeService (Slice 14c), and a guest's identity documents, once somebody agreed to it, through
 * SealedFiles (D-394); a guest list sent as a file goes with the wedding's guests, through GuestListFiles (D-395). The
 * storage adapter, the AV scanner and the image processor are global (StorageModule; ClamAV in production, chosen by
 * AV_PROVIDER).
 */
@Module({
  controllers: [DocumentsController, DocumentsAdminController],
  providers: [
    DocumentsService,
    DocumentVersionsService,
    DocumentReads,
    DocumentIntakePurgeService,
    SealedFiles,
    GuestListFiles,
    DocumentsRepository,
    DocumentsAdminService,
    DocumentsAdminRepository,
  ],
  exports: [
    DocumentsService,
    DocumentVersionsService,
    DocumentReads,
    DocumentIntakePurgeService,
    SealedFiles,
    GuestListFiles,
  ],
})
export class DocumentsModule {}
