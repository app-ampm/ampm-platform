import {
  DOCUMENT_OWNER_TYPES,
  documentOwnerLabel,
  documentTypeLabel,
  documentVisibility,
  fileSizeText,
  formatMoment,
  listedDocumentType,
  type DocumentAccessLinkView,
  type DocumentAdminView,
  type DocumentLinkStatus,
  type DocumentOwnerType,
  type DocumentVisibility,
} from "@ampm/core";
import type { SelectOption, StatusTone } from "@ampm/ui";

/*
 * The words of the files page (Admin-Files, TW-44, D-238): each file, who can open it, and its links.
 */

export { documentOwnerLabel, documentTypeLabel, formatMoment };

const VISIBILITY_LABEL: Record<DocumentVisibility, string> = {
  internal: "Only the team",
  client: "The client",
  guest: "Guests",
  public: "Everyone",
};

export function visibilityLabel(visibility: DocumentVisibility): string {
  return VISIBILITY_LABEL[visibility];
}

/** Only the team is the quiet default; anyone beyond it stands out, in deep peacock. */
export function visibilityTone(visibility: DocumentVisibility): StatusTone {
  return visibility === "internal" ? "info" : "success";
}

const LINK_CHIP: Record<DocumentLinkStatus, { label: string; tone: StatusTone }> = {
  active: { label: "Open", tone: "success" },
  expired: { label: "Ran out", tone: "neutral" },
  used: { label: "Used up", tone: "neutral" },
  revoked: { label: "Closed", tone: "danger" },
};

export function linkChip(status: DocumentLinkStatus): { label: string; tone: StatusTone } {
  return LINK_CHIP[status];
}

/** "Opened 1 of 3 times". */
export function downloadsLabel(
  link: Pick<DocumentAccessLinkView, "downloadCount" | "maxDownloads">,
): string {
  const unit = link.maxDownloads === 1 ? "time" : "times";
  return `Opened ${link.downloadCount} of ${link.maxDownloads} ${unit}`;
}

/** "None open", "1 open", "3 open". */
export function openLinksLabel(count: number): string {
  return count === 0 ? "None open" : `${count} open`;
}

/** "PDF, 2 KB, version 2", the facts under a file’s name. */
export function fileFacts(
  document: Pick<DocumentAdminView, "mimeType" | "sizeBytes" | "versionNumber">,
): string {
  const kind = document.mimeType.split("/").at(-1)?.toUpperCase() ?? document.mimeType;
  const size = document.sizeBytes === null ? null : fileSizeText(document.sizeBytes);
  return [kind, size, `version ${document.versionNumber}`].filter(Boolean).join(", ");
}

/** A row read out as one phrase. */
export function documentSummary(document: DocumentAdminView): string {
  return [
    document.title,
    documentTypeLabel(document.documentType),
    `belongs to: ${documentOwnerLabel(document.ownerType).toLowerCase()}`,
    `who can open it: ${visibilityLabel(document.visibility).toLowerCase()}`,
    `links: ${openLinksLabel(document.activeLinks).toLowerCase()}`,
  ].join(", ");
}

export type OwnerFilter = DocumentOwnerType | "all";
export type TypeFilter = DocumentAdminView["documentType"] | "all";
export type VisibilityFilter = DocumentVisibility | "all";

export const OWNER_OPTIONS: readonly SelectOption<OwnerFilter>[] = [
  { value: "all", label: "Anything" },
  ...DOCUMENT_OWNER_TYPES.map((owner) => ({ value: owner, label: documentOwnerLabel(owner) })),
];

export const TYPE_OPTIONS: readonly SelectOption<TypeFilter>[] = [
  { value: "all", label: "Every kind" },
  ...listedDocumentType.options.map((type) => ({ value: type, label: documentTypeLabel(type) })),
];

export const VISIBILITY_OPTIONS: readonly SelectOption<VisibilityFilter>[] = [
  { value: "all", label: "Anyone" },
  ...documentVisibility.options.map((visibility) => ({
    value: visibility,
    label: visibilityLabel(visibility),
  })),
];
