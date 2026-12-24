import type { WeddingRepresentative } from "@ampm/core";

import type { RepresentativeRow } from "./wedding-family.repository.js";

/** One representative for staff: who they are, how they sign in, and whether they have yet. */
export function toRepresentative(
  row: RepresentativeRow,
  { relation, keepsSignIn }: { readonly relation: string | null; readonly keepsSignIn: boolean },
): WeddingRepresentative {
  const { name, email, phone, status } = row.user;
  return {
    userId: row.userId,
    name,
    clientSide: row.clientSide,
    relation,
    email,
    phone,
    status: status === "invited" ? "invited" : "active",
    invitedAt: row.invitedAt?.toISOString() ?? null,
    keepsSignIn,
  };
}
