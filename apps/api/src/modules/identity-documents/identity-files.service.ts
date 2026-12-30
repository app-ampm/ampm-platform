import { Injectable } from "@nestjs/common";
import { errors, type DocumentLinkView } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { isoDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { DocumentOwner } from "../documents/documents.repository.js";
import { DocumentsService, type LinkLimits } from "../documents/documents.service.js";
import { GuestAudit } from "../guests/guest-audit.service.js";
import { ConfigService } from "../admin/config/config.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { keptUntil } from "./guest-check-in.js";
import { IdentityCheckIns } from "./identity-check-ins.service.js";
import { IdentityDocumentsRepository } from "./identity-documents.repository.js";

/** The one title every such file has: nothing in the ordinary database says whose it is but the guarded table. */
const TITLE = "Identity document";

/** It is opened at once or not at all: a link that was passed on, or found later, opens nothing. */
const ONCE: LinkLimits = { ttlMs: 5 * 60 * 1000, maxDownloads: 1 };

const ownerOf = (ownerId: string): DocumentOwner => ({
  ownerType: "identity_document",
  ownerId,
  documentTypes: ["identity"],
});

/** Who sends a file: one of the team, or nobody AMPM knows by a login, whose page has to stand to the last. */
interface FileSender {
  readonly actorId: string | null;
  /** Asked once nothing can change any more; it throws when what the file is for no longer stands. */
  readonly stands?: ((tx: Prisma.TransactionClient) => Promise<void>) | undefined;
}

interface WaitedFor {
  readonly projectId: string;
  readonly documentId: string;
  readonly guestId: string;
}

/** The pictures of identity documents (D-392): each checked, cleaned and sealed in the restricted store. */
@Injectable()
export class IdentityFiles {
  constructor(
    private readonly prisma: PrismaService,
    private readonly documents: DocumentsService,
    private readonly records: WeddingRecords,
    private readonly repo: IdentityDocumentsRepository,
    private readonly checkIns: IdentityCheckIns,
    private readonly config: ConfigService,
    private readonly audit: GuestAudit,
  ) {}

  /** Keeps the file of one that was on its way. */
  async receive(
    { projectId, documentId, guestId }: WaitedFor,
    bytes: Buffer,
    { actorId, stands }: FileSender,
  ): Promise<void> {
    const nights = await this.checkIns.nights(projectId, [guestId]);
    const { identityDays } = await this.config.get("retention.periods");
    const of = { owner: ownerOf(documentId), accountId: null, projectId, previousVersionId: null };
    const input = { ...of, documentType: "identity", title: TITLE, bytes } as const;
    await this.documents.store(input, actorId, async ({ id: fileDocumentId }, tx) => {
      // Held before the guest's page shares it: two pictures that both shared it first would wait for each other.
      if (stands) await this.records.lock(projectId, tx);
      await stands?.(tx);
      const { dateTo } = await this.records.hold(projectId, tx);
      const retentionUntil = keptUntil(nights, isoDay(dateTo), identityDays);
      const file = { fileDocumentId, retentionUntil };
      const done = await this.repo.receive({ projectId, id: documentId }, file, actorId, tx);
      if (!done) throw errors.conflict("Another file was sent for this a moment ago. Look again");
      const after = { changedFields: ["file"], retentionUntil, replacedId: done.replacedId };
      const event = { entityType: "identity_document", entityId: documentId, projectId } as const;
      await this.audit.record({ action: "update", ...event, after }, tx);
    });
  }

  /** A link to one that works once, for somebody whose opening is written down already. */
  link(documentId: string, fileDocumentId: string, actorId: string): Promise<DocumentLinkView> {
    return this.documents.mintLink(fileDocumentId, ownerOf(documentId), actorId, ONCE);
  }
}
