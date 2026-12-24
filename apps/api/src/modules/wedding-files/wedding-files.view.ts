import type { FamilyFile, WeddingFile, WeddingFileVersion } from "@ampm/core";

import type { DocumentAuthor } from "../documents/document-reads.service.js";
import type { DocumentRow } from "../documents/documents.repository.js";
import { familyCopyOf, type KeptFile } from "./wedding-file.types.js";
import type { FiledPaper } from "./wedding-papers.service.js";

/** Who added files, by the id each document keeps of them. */
export type Authors = ReadonlyMap<string, DocumentAuthor>;

const authorOf = (authors: Authors, { uploadedBy }: DocumentRow): DocumentAuthor | null =>
  (uploadedBy && authors.get(uploadedBy)) || null;

const toVersion = (row: DocumentRow, authors: Authors): WeddingFileVersion => ({
  id: row.id,
  versionNumber: row.versionNumber,
  title: row.title,
  mimeType: row.mimeType,
  sizeBytes: row.sizeBytes,
  addedAt: row.createdAt.toISOString(),
  addedBy: authorOf(authors, row)?.name ?? null,
});

/** A file kept with the wedding itself, for the team. */
export const toWeddingFile = (file: KeptFile, authors: Authors): WeddingFile => ({
  ...toVersion(file.latest, authors),
  source: "wedding",
  type: file.type,
  byFamily: authorOf(authors, file.latest)?.isClient ?? false,
  about: null,
  familyVersion: familyCopyOf(file)?.versionNumber ?? null,
  earlier: file.earlier.map((row) => toVersion(row, authors)),
});

/** The file of a record, for the team. What it asks is on the record, for those who read it there. */
export const toPaperFile = (
  { source, about, isWithFamily, document }: FiledPaper,
  authors: Authors,
): WeddingFile => ({
  ...toVersion(document, authors),
  source,
  type: document.documentType,
  byFamily: false,
  about,
  familyVersion: isWithFamily ? document.versionNumber : null,
  earlier: [],
});

const familyFields = (row: DocumentRow) => ({
  id: row.id,
  type: row.documentType,
  title: row.title,
  mimeType: row.mimeType,
  sizeBytes: row.sizeBytes,
  addedAt: row.createdAt.toISOString(),
});

/** The copy of a file its family opens; that there is a newer one is the team's own business. */
export function toFamilyFile(row: DocumentRow, authors: Authors): FamilyFile {
  const author = authorOf(authors, row);
  return {
    ...familyFields(row),
    source: "wedding",
    addedBy: author?.isClient ? author.name : null,
    asks: null,
  };
}

/** The file of a record the family was sent; nothing for one that is never theirs. */
export function toFamilyPaper({ source, asks, document }: FiledPaper): FamilyFile[] {
  if (source === "bill" || source === "vendor_quote") return [];
  return [{ ...familyFields(document), source, addedBy: null, asks }];
}

/** Newest first, whatever each hangs on. */
export const newestFirst = <T extends { readonly addedAt: string; readonly id: string }>(
  files: readonly T[],
): T[] => [...files].sort((a, b) => b.addedAt.localeCompare(a.addedAt) || b.id.localeCompare(a.id));
