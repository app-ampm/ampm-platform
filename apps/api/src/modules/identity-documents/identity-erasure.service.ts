import { Injectable } from "@nestjs/common";

import { ERASED } from "../../common/guest-record.js";
import type { Agreed } from "../../common/kept-for-a-time.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { SealedFiles } from "../documents/sealed-files.service.js";

/** Four characters, as the database wants them, that are of no document. */
const NO_REFERENCE = "XXXX";

/**
 * Takes identity documents off for good (D-394, D-395), those that another took the place of too: the file and all that
 * was said of it go in one step. That there was one, its kind and who agreed to its deletion stay.
 */
@Injectable()
export class IdentityErasure {
  constructor(private readonly files: SealedFiles) {}

  /** Answers how many went; one that went before is not counted again. */
  async erase(
    where: Prisma.IdentityDocumentWhereInput,
    { by, at }: Agreed,
    tx: Prisma.TransactionClient,
  ): Promise<number> {
    const rows = await tx.identityDocument.findMany({
      where: { AND: [where, { erasedAt: null }] },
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
      data: {
        reference: NO_REFERENCE,
        issuingCountry: null,
        expiresOn: null,
        fileDocumentId: null,
        erasedAt: at,
        deletionApprovedBy: by,
        updatedBy: by,
      },
    });
    const ids = rows.flatMap(({ fileDocumentId }) => fileDocumentId ?? []);
    await this.files.erase({ ids, by, at }, tx);
    return rows.length;
  }
}
