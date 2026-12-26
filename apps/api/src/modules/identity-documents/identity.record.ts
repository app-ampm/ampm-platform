import { Injectable } from "@nestjs/common";

import {
  ERASED,
  type GuestErasure,
  GuestRecord,
  type Held,
  type HeldGuest,
} from "../../common/guest-record.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { SealedFiles } from "../documents/sealed-files.service.js";

/** Four characters, as the database wants them, that are of no document. */
const NO_REFERENCE = "XXXX";

/**
 * A guest's identity documents (D-394): `identity_documents`. RESTRICTED-IDENTITY goes into no file, so the one a guest
 * is given says no more than that there is one. Erased goes every one AMPM still has of them, those that another took
 * the place of too, with its file; that it was there, its kind and who agreed to its deletion stay.
 */
@Injectable()
export class IdentityRecord extends GuestRecord {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: SealedFiles,
  ) {
    super();
  }

  async held({ projectId, guestId }: HeldGuest): Promise<Held> {
    const where = { projectId, guestId, erasedAt: null };
    const count = await this.prisma.identityDocument.count({ where });
    const apart = count === 0 ? [] : ["your identity document, which is sealed apart"];
    return { parts: [], apart };
  }

  async erase(
    { projectId, people, by, at }: GuestErasure,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const guestId = { in: people.map((person) => person.guestId) };
    const rows = await tx.identityDocument.findMany({
      where: { projectId, guestId, erasedAt: null },
      select: { id: true, fileDocumentId: true },
    });
    const these = { id: { in: rows.map(({ id }) => id) } };
    await tx.identityDocument.updateMany({
      where: { ...these, deletedAt: null },
      data: { deletedAt: at },
    });
    await tx.identityDocument.updateMany({
      where: { ...these, otherName: { not: null } },
      data: { otherName: ERASED },
    });
    await tx.identityDocument.updateMany({
      where: these,
      data: { ...NOTHING, erasedAt: at, deletionApprovedBy: by, updatedBy: by },
    });
    const ids = rows.flatMap(({ fileDocumentId }) => fileDocumentId ?? []);
    await this.files.erase({ ids, by, at }, tx);
  }
}

const NOTHING = {
  reference: NO_REFERENCE,
  issuingCountry: null,
  expiresOn: null,
  fileDocumentId: null,
} as const satisfies Prisma.IdentityDocumentUncheckedUpdateManyInput;
