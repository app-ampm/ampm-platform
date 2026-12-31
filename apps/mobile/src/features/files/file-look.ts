import {
  CONTENT_KIND_FAMILY,
  chosenFileKind,
  capSizeText,
  contentKindFamilies,
  DOCUMENT_TYPE_RULES,
  documentTypeKinds,
  documentTypeMaxBytes,
  fileSizeText,
  spokenList,
  type DocumentType,
  type WeddingFile,
} from "@ampm/core";
import type { PickedFile } from "@ampm/ui";

import { documentKindLabel } from "@/features/hotels-admin/hotel-documents.format";

/*
 * What a wedding's file is called and what one may be, for its team and its family alike (TW-44, CP-38, D-339). No fetching.
 */

/** "PDF, 1.2 MB". */
export const kindAndSize = ({
  mimeType,
  sizeBytes,
}: Pick<WeddingFile, "mimeType" | "sizeBytes">): string =>
  [documentKindLabel(mimeType), sizeBytes === null ? null : fileSizeText(sizeBytes)]
    .filter(Boolean)
    .join(", ");

/**
 * Why a file somebody chose can't be sent as this, or null when it can. The server looks inside it again.
 *
 * @example
 * chosenFileProblem("contract", picked); // "Choose a PDF, JPEG or PNG"
 */
export function chosenFileProblem(
  type: DocumentType,
  file: Pick<PickedFile, "name" | "mimeType" | "sizeBytes">,
): string | null {
  const kind = chosenFileKind(file);
  const cap = kind ? DOCUMENT_TYPE_RULES[type][kind] : documentTypeMaxBytes(type);
  if (cap === undefined) {
    return `Choose a ${spokenList(contentKindFamilies(documentTypeKinds(type)))} file`;
  }
  if (file.sizeBytes <= cap) return null;
  const what = kind ? `This ${CONTENT_KIND_FAMILY[kind]} file` : "This file";
  return `${what} is over the ${capSizeText(cap)} limit`;
}
