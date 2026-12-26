import { Injectable } from "@nestjs/common";
import { rsvpReplyError, type RsvpIdentityRequest } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { GuestAudit } from "../guests/guest-audit.service.js";
import { IdentityDocumentsRepository } from "./identity-documents.repository.js";
import { IdentityFiles } from "./identity-files.service.js";
import { requireInDate } from "./require-in-date.js";

type Tx = Prisma.TransactionClient;

/** A household at its own page. */
interface HomeAt {
  readonly projectId: string;
  readonly householdId: string;
}

/**
 * Guests' identity documents by their own hand (AC-10.9, D-393): each is sent once, and nothing of it is ever read back
 * but that it came. The caller has shown that the page is this household's and that its wedding asks.
 */
@Injectable()
export class GuestIdentity {
  constructor(
    private readonly repo: IdentityDocumentsRepository,
    private readonly files: IdentityFiles,
    private readonly audit: GuestAudit,
  ) {}

  /** Whose of these AMPM has. */
  receivedOf(projectId: string, guestIds: readonly string[]): Promise<ReadonlySet<string>> {
    return this.repo.keptOf(projectId, guestIds);
  }

  /** Writes down what is on its way; `notice` is the privacy notice they agreed under. */
  async expect(
    projectId: string,
    { guestId, document, noticeVersion }: RsvpIdentityRequest,
    tx: Tx,
  ): Promise<string> {
    requireInDate(document, "document.expiresOn");
    await this.requireNone(projectId, guestId, tx);
    const sender = { collectedBy: null, consentNotice: noticeVersion };
    const id = await this.repo.expect({ projectId, guestId }, document, sender, tx);
    const after = { guestId, kind: document.kind, sentBy: "guest" };
    const of = { entityType: "identity_document", entityId: id, projectId } as const;
    await this.audit.record({ action: "create", ...of, after }, tx);
    return id;
  }

  /** Keeps its picture. `stands` is asked again whether the page still does, once nothing can change any more. */
  async receive(
    { projectId, householdId }: HomeAt,
    documentId: string,
    readFile: () => Promise<Buffer>,
    stands: (tx: Tx) => Promise<void>,
  ): Promise<void> {
    const waiting = await this.repo.waitingFrom(projectId, householdId, documentId);
    if (waiting === null) throw rsvpReplyError("changed");
    const { guestId } = waiting;
    await this.files.receive({ projectId, documentId, guestId }, await readFile(), {
      actorId: null,
      stands: async (tx) => {
        await stands(tx);
        await this.requireNone(projectId, guestId, tx);
      },
    });
  }

  /** Once AMPM has one, only the team puts another in its place. */
  private async requireNone(projectId: string, guestId: string, tx: Tx): Promise<void> {
    if ((await this.repo.keptOf(projectId, [guestId], tx)).size > 0) {
      throw rsvpReplyError("received");
    }
  }
}
