import { z } from "zod";

import { isoDateTime, money, uuid } from "./common";
import { documentType } from "./document-types";
import { weddingFileSource } from "./wedding-files";

/*
 * The files a wedding's own family may open (CP-38, D-339): what AMPM shared with it, what it sent itself, and the
 * papers of what it was sent already (its contract, an invoice, a vendor's price). Strict and narrow: never that a
 * newer copy is being made, nor that a file it can't open is there at all.
 */

/** What an invoice asks for, as the family reads it among its payments. */
export const familyFileAsks = z
  .object({ amount: money, dueDate: z.iso.date(), isPaid: z.boolean() })
  .strict();

export const familyFile = z
  .object({
    id: uuid,
    source: weddingFileSource.exclude(["bill", "vendor_quote"]),
    type: documentType,
    title: z.string(),
    mimeType: z.string(),
    sizeBytes: z.number().int().nonnegative().nullable(),
    addedAt: isoDateTime,
    /** Whoever of the family added it; null for one AMPM did. */
    addedBy: z.string().nullable(),
    asks: familyFileAsks.nullable(),
  })
  .strict();
export type FamilyFile = z.infer<typeof familyFile>;

/** Newest first. */
export const familyFileList = z.object({ items: z.array(familyFile) }).strict();
export type FamilyFileList = z.infer<typeof familyFileList>;

/**
 * The programme as a file (CP-38, D-339): a PDF to print, or the days for a phone's calendar; of one function, or of
 * every one that still stands when none is named.
 */
export const programmeFileRequest = z
  .object({ as: z.enum(["pdf", "calendar"]), functionId: uuid.nullable() })
  .strict();
export type ProgrammeFileRequest = z.infer<typeof programmeFileRequest>;
