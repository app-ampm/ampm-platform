import {
  DOCUMENT_OWNER_TYPES,
  DOCUMENT_TYPES,
  documentOwnerLabel,
  documentTypeLabel,
  documentVisibility,
  fileSizeText,
  formatMoment,
  type DocumentAccessLinkView,
  type DocumentAdminView,
  type DocumentLinkStatus,
  type DocumentOwnerType,
  type DocumentType,
  type DocumentVisibility,
} from "@ampm/core";
import type { SelectOption, StatusTone } from "@ampm/ui";

/*
 * The words the TW-44 documents screen (D-238) puts on files and their access links.
 */

export { documentOwnerLabel, documentTypeLabel, formatMoment };

const VISIBILITY_LABEL: Record<DocumentVisibility, string> = {
  internal: "Internal",
  client: "Client",
  guest: "Guest",
  public: "Public",
};

export function visibilityLabel(visibility: DocumentVisibility): string {
  return VISIBILITY_LABEL[visibility];
}

/** Internal is the quiet default; anything wider than the team stands out. */
export function visibilityTone(visibility: DocumentVisibility): StatusTone {
  return visibility === "internal" ? "neutral" : "warning";
}

const LINK_CHIP: Record<DocumentLinkStatus, { label: string; tone: StatusTone }> = {
  active: { label: "Open", tone: "success" },
  expired: { label: "Expired", tone: "neutral" },
  used: { label: "Used up", tone: "neutral" },
  revoked: { label: "Revoked", tone: "danger" },
};

export function linkChip(status: DocumentLinkStatus): { label: string; tone: StatusTone } {
  return LINK_CHIP[status];
}

/** "1 of 3 downloads". */
export function downloadsLabel(
  link: Pick<DocumentAccessLinkView, "downloadCount" | "maxDownloads">,
): string {
  const unit = link.maxDownloads === 1 ? "download" : "downloads";
  return `${link.downloadCount} of ${link.maxDownloads} ${unit}`;
}

/** "No open links", "1 open link", "3 open links". */
export function openLinksLabel(count: number): string {
  if (count === 0) return "No open links";
  return count === 1 ? "1 open link" : `${count} open links`;
}

/** "PDF · 2 KB · version 2", the facts under a file's title. */
export function fileFacts(
  document: Pick<DocumentAdminView, "mimeType" | "sizeBytes" | "versionNumber">,
): string {
  const kind = document.mimeType.split("/").at(-1)?.toUpperCase() ?? document.mimeType;
  const size = document.sizeBytes === null ? null : fileSizeText(document.sizeBytes);
  return [kind, size, `version ${document.versionNumber}`].filter(Boolean).join(" · ");
}

/** A row read out as one phrase. */
export function documentSummary(document: DocumentAdminView): string {
  return [
    document.title,
    documentTypeLabel(document.documentType),
    `belongs to a ${documentOwnerLabel(document.ownerType).toLowerCase()}`,
    `${visibilityLabel(document.visibility)} visibility`,
    openLinksLabel(document.activeLinks),
  ].join(", ");
}

export type OwnerFilter = DocumentOwnerType | "all";
export type TypeFilter = DocumentType | "all";
export type VisibilityFilter = DocumentVisibility | "all";

export const OWNER_OPTIONS: readonly SelectOption<OwnerFilter>[] = [
  { value: "all", label: "Every record" },
  ...DOCUMENT_OWNER_TYPES.map((owner) => ({ value: owner, label: documentOwnerLabel(owner) })),
];

export const TYPE_OPTIONS: readonly SelectOption<TypeFilter>[] = [
  { value: "all", label: "Every type" },
  ...DOCUMENT_TYPES.map((type) => ({ value: type, label: documentTypeLabel(type) })),
];

export const VISIBILITY_OPTIONS: readonly SelectOption<VisibilityFilter>[] = [
  { value: "all", label: "Any visibility" },
  ...documentVisibility.options.map((visibility) => ({
    value: visibility,
    label: visibilityLabel(visibility),
  })),
];
