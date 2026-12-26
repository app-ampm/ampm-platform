import { Injectable } from "@nestjs/common";
import type { IdentityDocumentRequest } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { storedDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

/** What says that one is there, and no more. */
const LISTED = {
  id: true,
  guestId: true,
  kind: true,
  otherName: true,
  collectedBy: true,
  receivedAt: true,
} as const satisfies Prisma.IdentityDocumentSelect;

/** What its opening says beside. */
const OPENED = {
  ...LISTED,
  reference: true,
  issuingCountry: true,
  expiresOn: true,
  fileDocumentId: true,
  file: { select: { mimeType: true } },
} as const satisfies Prisma.IdentityDocumentSelect;

export type IdentityDocumentRow = Prisma.IdentityDocumentGetPayload<{ select: typeof LISTED }>;
export type OpenedIdentityRow = Prisma.IdentityDocumentGetPayload<{ select: typeof OPENED }>;

/** One whose file came and is still there, of a guest who is still on the list. */
const KEPT = {
  deletedAt: null,
  receivedAt: { not: null },
  fileDocumentId: { not: null },
  guest: { deletedAt: null },
} as const satisfies Prisma.IdentityDocumentWhereInput;

/** Said to be on its way. */
const WAITING = { deletedAt: null, receivedAt: null, guest: { deletedAt: null } } as const;

/** Who writes, and by which words the guest agreed: the team member, or nobody and the notice they read. */
export interface IdentitySender {
  readonly collectedBy: string | null;
  readonly consentNotice: string | null;
}

/** What is kept of a file once it came. */
export interface ReceivedFile {
  readonly fileDocumentId: string;
  readonly retentionUntil: string;
}

/**
 * Queries on `identity_documents` (D-392), RESTRICTED-IDENTITY. No other code of the API reads this table, and only
 * `find` reads what an opening says.
 */
@Injectable()
export class IdentityDocumentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Those of a household's people that are kept, in the order they came; null when there is no such household. */
  async ofHousehold(projectId: string, householdId: string): Promise<IdentityDocumentRow[] | null> {
    const home = await this.prisma.familyGroup.findFirst({
      where: { id: householdId, projectId, deletedAt: null },
      select: { id: true },
    });
    if (!home) return null;
    return this.prisma.identityDocument.findMany({
      where: { projectId, ...KEPT, guest: { deletedAt: null, familyGroupId: householdId } },
      orderBy: [{ receivedAt: "asc" }, { id: "asc" }],
      select: LISTED,
    });
  }

  /** One that is kept, with what its opening says. */
  find(projectId: string, id: string): Promise<OpenedIdentityRow | null> {
    return this.prisma.identityDocument.findFirst({
      where: { id, projectId, ...KEPT },
      select: OPENED,
    });
  }

  /** Whether the guest is on the wedding's list. */
  async hasGuest(projectId: string, guestId: string, tx: Tx): Promise<boolean> {
    const where = { id: guestId, projectId, deletedAt: null };
    return (await tx.guest.count({ where })) === 1;
  }

  /** Whose is on its way under this id; null when none is. */
  async waiting(projectId: string, id: string): Promise<{ guestId: string } | null> {
    return this.prisma.identityDocument.findFirst({
      where: { id, projectId, ...WAITING },
      select: { guestId: true },
    });
  }

  /** The same, of one that somebody of this household said would come. */
  async waitingFrom(
    projectId: string,
    householdId: string,
    id: string,
  ): Promise<{ guestId: string } | null> {
    const guest = { deletedAt: null, familyGroupId: householdId };
    return this.prisma.identityDocument.findFirst({
      where: { id, projectId, ...WAITING, collectedBy: null, guest },
      select: { guestId: true },
    });
  }

  /** Which of these guests have one that is kept. */
  async keptOf(
    projectId: string,
    guestIds: readonly string[],
    tx: Tx = this.prisma,
  ): Promise<ReadonlySet<string>> {
    const rows = await tx.identityDocument.findMany({
      where: { projectId, ...KEPT, guestId: { in: [...guestIds] } },
      select: { guestId: true },
    });
    return new Set(rows.map(({ guestId }) => guestId));
  }

  /** Writes down that one is on its way, over whatever was said before of one that never came. */
  async expect(
    { projectId, guestId }: { readonly projectId: string; readonly guestId: string },
    { hasConsent: _yes, expiresOn, ...said }: IdentityDocumentRequest,
    sender: IdentitySender,
    tx: Tx,
  ): Promise<string> {
    const data = {
      ...said,
      ...sender,
      expiresOn: expiresOn === null ? null : storedDay(expiresOn),
      consentAt: new Date(),
    };
    const before = await tx.identityDocument.findFirst({
      where: { projectId, guestId, ...WAITING },
      select: { id: true },
    });
    const by = sender.collectedBy;
    const { id } = before
      ? await tx.identityDocument.update({
          where: { id: before.id },
          data: { ...data, updatedBy: by },
          select: { id: true },
        })
      : await tx.identityDocument.create({
          data: { ...data, projectId, guestId, createdBy: by },
          select: { id: true },
        });
    return id;
  }

  /**
   * Its file came: it takes the place of the one kept before, which stays, out of everybody's reach, until its deletion
   * is approved (Q17). Answers which that was, or false when it is no longer waited for.
   */
  async receive(
    { projectId, id }: { readonly projectId: string; readonly id: string },
    { fileDocumentId, retentionUntil }: ReceivedFile,
    actorId: string | null,
    tx: Tx,
  ): Promise<{ readonly replacedId: string | null } | false> {
    const waiting = await tx.identityDocument.findFirst({
      where: { id, projectId, ...WAITING },
      select: { guestId: true },
    });
    if (!waiting) return false;
    const now = new Date();
    const kept = {
      projectId,
      guestId: waiting.guestId,
      deletedAt: null,
      receivedAt: { not: null },
    };
    const before = await tx.identityDocument.findFirst({ where: kept, select: { id: true } });
    await tx.identityDocument.updateMany({
      where: kept,
      data: { deletedAt: now, updatedBy: actorId },
    });
    const file = { fileDocumentId, retentionUntil: storedDay(retentionUntil), receivedAt: now };
    await tx.identityDocument.update({ where: { id }, data: { ...file, updatedBy: actorId } });
    return { replacedId: before?.id ?? null };
  }
}
