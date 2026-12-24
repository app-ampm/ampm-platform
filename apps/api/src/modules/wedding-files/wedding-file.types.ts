import { weddingFileType, type WeddingFileType } from "@ampm/core";

import type { DocumentOwner, DocumentRow } from "../documents/documents.repository.js";
import type { OwnedDocument } from "../documents/document-versions.service.js";

/** One file of one wedding, by the id of a copy of it. */
export interface WeddingFileAt {
  readonly projectId: string;
  readonly fileId: string;
}

/**
 * Whose the files kept with a wedding itself are. Never `wedding_project`: that is what AMPM prints for its family (a
 * statement of the budget, the programme), which is made on demand and is nobody's upload.
 */
export const filesOf = (projectId: string): DocumentOwner => ({
  ownerType: "wedding_file",
  ownerId: projectId,
});

/** A file kept with a wedding, with the kind it was added as. */
export interface KeptFile extends OwnedDocument {
  readonly type: WeddingFileType;
}

/** The files among these documents; every one is, unless a kind was since taken away. */
export const keptFiles = (documents: readonly OwnedDocument[]): KeptFile[] =>
  documents.flatMap((document) => {
    const type = weddingFileType.safeParse(document.latest.documentType);
    return type.success ? [{ ...document, type: type.data }] : [];
  });

/** Every copy of a file, the newest first. */
export const copiesOf = ({ latest, earlier }: OwnedDocument): readonly DocumentRow[] => [
  latest,
  ...earlier,
];

/**
 * The copy the family opens: the newest AMPM has shared, so a newer one it is still working on is not theirs yet;
 * null while there is none.
 */
export const familyCopyOf = (document: OwnedDocument): DocumentRow | null =>
  copiesOf(document).find(({ visibility }) => visibility === "client") ?? null;
