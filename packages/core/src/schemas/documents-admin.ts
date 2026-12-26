import { z } from "zod";

import { cursorQuery, isoDateTime, page, uuid } from "./common.js";
import { documentType } from "./document-types.js";

/*
 * TW-44 documents (W7 slice 7d-2, D-238): one list of every stored file across the records that own
 * them, for the Super Admin, with each file's access links. Visibility is shown, not edited: a client
 * reaches a file through its own record, and only one kept with a wedding itself is shared by its
 * visibility, from that wedding's own files (`wedding-files.ts`, D-339).
 */

/** The records that own documents today, as `documents.owner_type` stores them. */
export const DOCUMENT_OWNER_TYPES = [
  "hotel",
  "hotel_info_request",
  "hotel_wedding_reference",
  "hotel_proposal",
  "service_agreement",
  "booking_milestone",
  "approval",
  "task",
  "contract",
  "invoice",
  "wedding_project",
  "vendor",
  "vendor_assignment",
  "vendor_quote",
  "vendor_proposal",
  "wedding_file",
  "function",
] as const;
export const documentOwnerType = z.enum(DOCUMENT_OWNER_TYPES);
export type DocumentOwnerType = z.infer<typeof documentOwnerType>;

const OWNER_LABEL: Readonly<Record<DocumentOwnerType, string>> = {
  hotel: "Hotel",
  hotel_info_request: "Hotel form",
  hotel_wedding_reference: "Wedding reference",
  hotel_proposal: "Hotel proposal",
  service_agreement: "Service agreement",
  booking_milestone: "Booking milestone",
  approval: "Family’s decision",
  task: "Task",
  contract: "Contract",
  invoice: "Invoice",
  wedding_project: "Wedding",
  vendor: "Vendor",
  vendor_assignment: "Vendor on a wedding",
  vendor_quote: "Vendor’s quote",
  vendor_proposal: "Vendor proposal",
  wedding_file: "Wedding’s files",
  function: "Function",
};

/**
 * The record a document belongs to, as staff read it; an owner type the list does not know yet keeps
 * its stored key.
 *
 * @example documentOwnerLabel("hotel_proposal"); // "Hotel proposal"
 */
export function documentOwnerLabel(ownerType: string): string {
  const known = documentOwnerType.safeParse(ownerType);
  return known.success ? OWNER_LABEL[known.data] : ownerType;
}

/** The types the list may hold: every one but a guest's identity document, which no list of files names (D-392). */
export const listedDocumentType = documentType.exclude(["identity"]);

export const documentVisibility = z.enum(["internal", "client", "guest", "public"]);
export type DocumentVisibility = z.infer<typeof documentVisibility>;

/** `GET /documents-admin/documents`: the latest version of each file, newest first. */
export const documentsAdminQuery = cursorQuery
  .extend({
    ownerType: documentOwnerType.optional(),
    documentType: listedDocumentType.optional(),
    visibility: documentVisibility.optional(),
    q: z.string().trim().min(1).max(100).optional(),
  })
  .strict();
export type DocumentsAdminQuery = z.infer<typeof documentsAdminQuery>;

/** One file in the list: its latest version, and how many of its links can still be opened. */
export const documentAdminView = z
  .object({
    id: uuid,
    title: z.string(),
    documentType: listedDocumentType,
    ownerType: z.string(),
    ownerId: uuid,
    mimeType: z.string(),
    sizeBytes: z.number().int().min(0).nullable(),
    versionNumber: z.number().int().min(1),
    visibility: documentVisibility,
    createdAt: isoDateTime,
    activeLinks: z.number().int().min(0),
  })
  .strict();
export type DocumentAdminView = z.infer<typeof documentAdminView>;

export const documentAdminList = page(documentAdminView);
export type DocumentAdminList = z.infer<typeof documentAdminList>;

/** Where an access link stands: still openable, past its time, out of downloads, or revoked. */
export const documentLinkStatus = z.enum(["active", "expired", "used", "revoked"]);
export type DocumentLinkStatus = z.infer<typeof documentLinkStatus>;

/** A minted access link, without its token (SECRET, never on the wire). */
export const documentAccessLinkView = z
  .object({
    id: uuid,
    createdAt: isoDateTime,
    expiresAt: isoDateTime,
    downloadCount: z.number().int().min(0),
    maxDownloads: z.number().int().min(1),
    revokedAt: isoDateTime.nullable(),
    status: documentLinkStatus,
  })
  .strict();
export type DocumentAccessLinkView = z.infer<typeof documentAccessLinkView>;

/** `GET /documents-admin/documents/:id`: the file and its latest links, newest first. */
export const documentAdminDetail = z
  .object({ document: documentAdminView, links: z.array(documentAccessLinkView) })
  .strict();
export type DocumentAdminDetail = z.infer<typeof documentAdminDetail>;

/**
 * A link's status at `now`: a revoked link stays revoked; otherwise it is used once its downloads run
 * out, and expired once its time has passed.
 *
 * @example linkStatus({ revokedAt: null, expiresAt, downloadCount: 1, maxDownloads: 3 }, new Date());
 */
export function linkStatus(
  link: {
    readonly revokedAt: Date | string | null;
    readonly expiresAt: Date | string;
    readonly downloadCount: number;
    readonly maxDownloads: number;
  },
  now: Date,
): DocumentLinkStatus {
  if (link.revokedAt !== null) return "revoked";
  if (link.downloadCount >= link.maxDownloads) return "used";
  return new Date(link.expiresAt).getTime() <= now.getTime() ? "expired" : "active";
}
