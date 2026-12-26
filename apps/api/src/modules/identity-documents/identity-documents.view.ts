import type { IdentityDocument, IdentityWay } from "@ampm/core";

import type { IdentityDocumentRow } from "./identity-documents.repository.js";

/** That one is there, and how the reader may open it. */
export function identityView(
  { collectedBy, receivedAt, ...row }: IdentityDocumentRow,
  way: IdentityWay,
): IdentityDocument {
  if (receivedAt === null) throw new Error("an identity document whose file never came was listed");
  const { id, guestId, kind, otherName } = row;
  const sentBy = collectedBy === null ? "guest" : "team";
  return { id, guestId, kind, otherName, sentBy, sentAt: receivedAt.toISOString(), way };
}
