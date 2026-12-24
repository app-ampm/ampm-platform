import { z } from "zod";

import { isoDateTime, storableText, uuid } from "./common";
import { documentType, type DocumentType } from "./document-types";

/*
 * Every file of one wedding (TW-44, D-339), as the team reads it: those kept with the wedding itself, and those that
 * hang on a record of it (an invoice, a contract, a vendor's price). One on a record is opened by whoever reads that
 * record, and a reader is sent only what they may open. No amount is on this list: it is read on the record.
 */

/** What is kept with a wedding itself, on no other record. */
export const WEDDING_FILE_TYPES = [
  "contract",
  "guest_list",
  "schedule",
  "floor_plan",
  "menu",
  "reference",
  "other",
] as const satisfies readonly DocumentType[];
export const weddingFileType = z.enum(WEDDING_FILE_TYPES);
export type WeddingFileType = z.infer<typeof weddingFileType>;

/** What a family may add of its own (permission-matrix §6). */
export const FAMILY_FILE_TYPES = [
  "contract",
  "guest_list",
  "reference",
  "other",
] as const satisfies readonly WeddingFileType[];
export const familyFileType = z.enum(FAMILY_FILE_TYPES);
export type FamilyFileType = z.infer<typeof familyFileType>;

/** The most files kept with one wedding, and the most versions of one of them. */
export const WEDDING_FILES_MAX = 300;
export const WEDDING_FILE_VERSIONS_MAX = 30;
export const WEDDING_FILE_TITLE_MAX = 120;

/** What a file hangs on: the wedding itself, or one of its records, which then decides who opens it. */
export const weddingFileSource = z.enum([
  "wedding",
  "contract",
  "invoice",
  "bill",
  "vendor_proposal",
  "vendor_quote",
]);
export type WeddingFileSource = z.infer<typeof weddingFileSource>;

/** One copy of a file, opened by its id. */
export const weddingFileVersion = z
  .object({
    id: uuid,
    versionNumber: z.number().int().positive(),
    title: z.string(),
    mimeType: z.string(),
    sizeBytes: z.number().int().nonnegative().nullable(),
    addedAt: isoDateTime,
    /** Whoever added it, of AMPM or of the family; null when their account is gone. */
    addedBy: z.string().nullable(),
  })
  .strict();
export type WeddingFileVersion = z.infer<typeof weddingFileVersion>;

/** A file by its newest copy, whose id is what a change names. */
export const weddingFile = weddingFileVersion
  .extend({
    source: weddingFileSource,
    type: documentType,
    /** The family sent it, so it stays as they sent it. */
    byFamily: z.boolean(),
    /** The hotel or the vendor it is about; null for AMPM's own papers and the family's. */
    about: z.string().nullable(),
    /** The version the family opens now; null while the team keeps it to itself. */
    familyVersion: z.number().int().positive().nullable(),
    /** The copies it replaced, the newest first; for one kept with the wedding itself. */
    earlier: z.array(weddingFileVersion),
  })
  .strict();
export type WeddingFile = z.infer<typeof weddingFile>;

/** Newest first. */
export const weddingFileList = z.object({ items: z.array(weddingFile) }).strict();
export type WeddingFileList = z.infer<typeof weddingFileList>;

const title = storableText().min(1).max(WEDDING_FILE_TITLE_MAX);

/** The query of the team's upload; the file is the body. `replaces` names the newest copy of the one it follows. */
export const weddingFileUploadQuery = z
  .object({ type: weddingFileType, title, replaces: uuid.optional() })
  .strict();
export type WeddingFileUploadQuery = z.infer<typeof weddingFileUploadQuery>;

/** The query of a family's upload; the file is the body. */
export const familyFileUploadQuery = z.object({ type: familyFileType, title }).strict();
export type FamilyFileUploadQuery = z.infer<typeof familyFileUploadQuery>;

/** Where a file is looked for. */
export const WEDDING_FILE_SHELVES = ["contracts", "invoices", "offers", "plans", "others"] as const;
export type WeddingFileShelf = (typeof WEDDING_FILE_SHELVES)[number];

const SHELF_OF_SOURCE: Readonly<Record<Exclude<WeddingFileSource, "wedding">, WeddingFileShelf>> = {
  contract: "contracts",
  invoice: "invoices",
  bill: "invoices",
  vendor_proposal: "offers",
  vendor_quote: "offers",
};
const SHELF_OF_TYPE: Readonly<Partial<Record<DocumentType, WeddingFileShelf>>> = {
  contract: "contracts",
  schedule: "plans",
  floor_plan: "plans",
  menu: "plans",
};

/**
 * Where a file is looked for: by the record it hangs on, or by what it is when it is on none.
 *
 * @example
 * weddingFileShelf({ source: "wedding", type: "floor_plan" }); // "plans"
 */
export function weddingFileShelf({
  source,
  type,
}: {
  readonly source: WeddingFileSource;
  readonly type: DocumentType;
}): WeddingFileShelf {
  return source === "wedding" ? (SHELF_OF_TYPE[type] ?? "others") : SHELF_OF_SOURCE[source];
}
