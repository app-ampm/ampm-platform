import { Injectable } from "@nestjs/common";
import {
  errors,
  IDENTITY_ERRORS,
  type IdentityOpenRequest,
  type OpenedIdentityDocument,
} from "@ampm/core";
import { identityWay } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { isoDay } from "../../db/stored-times.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { GuestAudit } from "../guests/guest-audit.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { asksWhy, lastChange } from "./guest-check-in.js";
import { IdentityCheckIns } from "./identity-check-ins.service.js";
import { IdentityDocumentsRepository } from "./identity-documents.repository.js";
import type { IdentityDocumentRef } from "./identity-documents.service.js";
import { IdentityFiles } from "./identity-files.service.js";
import { IdentityNotices } from "./identity-notices.js";

/**
 * Opening a guest's identity document (P-5, AC-12.10, D-392). In this order: whether this person may, now; the event
 * that says who did, committed; only then what is in it, with a link that works once; and word to the Super Admins.
 * Whoever may not is answered as if there were none. A Super Admin says why, and so does one who opens it for a check-in
 * whose room they arranged themselves within the last day.
 */
@Injectable()
export class IdentityOpenings {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly repo: IdentityDocumentsRepository,
    private readonly checkIns: IdentityCheckIns,
    private readonly files: IdentityFiles,
    private readonly audit: GuestAudit,
    private readonly notices: IdentityNotices,
  ) {}

  async open(
    principal: Principal,
    access: Access,
    { projectId, documentId }: IdentityDocumentRef,
    { reason }: IdentityOpenRequest,
  ): Promise<OpenedIdentityDocument> {
    const wedding = await this.records.require(principal, access, projectId);
    const row = await this.repo.find(projectId, documentId);
    if (!row?.fileDocumentId || !row.file) throw errors.notFound();
    const changes = (await this.checkIns.today(wedding, [row])).get(row.guestId);
    const isCheckingIn = changes !== undefined;
    const way = identityWay(toPolicyPrincipal(principal), { projectId, isCheckingIn });
    if (!way) throw errors.notFound();
    const openedBy = staffId(principal);
    if (reason === null && asksWhy(way, changes ?? [], openedBy)) {
      throw errors.validation([{ path: "reason", message: IDENTITY_ERRORS.reason }]);
    }
    const of = { entityType: "identity_document", entityId: documentId, projectId } as const;
    const room = way === "check_in" ? { room: lastChange(changes ?? []) } : {};
    const after = { guestId: row.guestId, way, reason, ...room };
    await this.prisma.$transaction((tx) =>
      this.audit.record({ action: "restricted_read", ...of, after }, tx),
    );
    await this.notices.opened(projectId, openedBy);
    const link = await this.files.link(documentId, row.fileDocumentId, openedBy);
    const { reference, issuingCountry } = row;
    const isPicture = row.file.mimeType.startsWith("image/");
    const expiresOn = row.expiresOn && isoDay(row.expiresOn);
    return { reference, issuingCountry, expiresOn, isPicture, link };
  }
}
