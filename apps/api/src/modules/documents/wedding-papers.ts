import type { Money, WeddingFileSource } from "@ampm/core";

import type { Principal } from "../../policy/principal.types.js";
import type { DocumentOwner } from "./documents.repository.js";

/** The file of a record of a wedding, as the module that keeps the record offers it to the wedding's list of files. */
export interface WeddingPaper {
  readonly documentId: string;
  /** The record the document is stored under, which its link is minted by. */
  readonly owner: DocumentOwner;
  readonly source: Exclude<WeddingFileSource, "wedding">;
  /** The hotel or the vendor it is about, where the file's own name doesn't say it. */
  readonly about: string | null;
  /** Whether the family may open it, because the record is shared with them. */
  readonly isWithFamily: boolean;
  /** For an invoice of AMPM's: what it asks, which its family reads among its payments. */
  readonly asks: {
    readonly amount: Money;
    readonly dueDate: string;
    readonly isPaid: boolean;
  } | null;
}

/**
 * What a module that keeps files on a wedding's records says of them (D-339, AC-20.5: access follows the owning
 * record). The caller has shown that the reader reaches the wedding; which records they read of it is said here.
 */
export interface WeddingPaperSource {
  /** Those this member of staff may open. */
  readonly forTeam: (principal: Principal, projectId: string) => Promise<readonly WeddingPaper[]>;
  /** Those the wedding's own family may. */
  readonly forFamily: (projectId: string) => Promise<readonly WeddingPaper[]>;
}
