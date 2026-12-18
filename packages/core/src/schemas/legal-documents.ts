import { z } from "zod";

import { isoDateTime, storableText, uuid } from "./common";
import { legalVersion, legalVersions } from "./legal-consent";

/*
 * The legal texts (D-242): the privacy notice and the terms everyone accepts (D-231), and the refund
 * page (Q3). The Super Admin drafts a version in the admin console and publishes it; the newest
 * published version of a kind is the one in force, and the public site shows it. A text is plain:
 * `## ` starts a heading, `- ` a list item, and a blank line ends a paragraph.
 */

export const LEGAL_DOCUMENT_KINDS = ["privacy", "terms", "refunds"] as const;
export const legalDocumentKind = z.enum(LEGAL_DOCUMENT_KINDS);
export type LegalDocumentKind = z.infer<typeof legalDocumentKind>;

/** The two kinds whose version is configuration `legal.versions`: publishing one asks everyone again. */
export function isConsentedLegalKind(kind: LegalDocumentKind): kind is "privacy" | "terms" {
  return kind === "privacy" || kind === "terms";
}

/** A legal text's longest body, in characters: a long privacy notice is about a fifth of this. */
export const LEGAL_BODY_MAX = 60_000;
export const legalDocumentBody = storableText().trim().min(1).max(LEGAL_BODY_MAX);

export const legalDocumentStatus = z.enum(["draft", "published"]);
export type LegalDocumentStatus = z.infer<typeof legalDocumentStatus>;

/**
 * A new draft of a legal text. At most one draft per kind; its version must be new for the kind.
 *
 * @example
 * legalDocumentDraftRequest.parse({ kind: "privacy", version: "2027-01", body: "## Who we are\nAMPM…" });
 */
export const legalDocumentDraftRequest = z
  .object({ kind: legalDocumentKind, version: legalVersion, body: legalDocumentBody })
  .strict();
export type LegalDocumentDraftRequest = z.infer<typeof legalDocumentDraftRequest>;

/** Changing a draft's version or text; a published version never changes. */
export const legalDocumentUpdateRequest = z
  .object({ version: legalVersion, body: legalDocumentBody })
  .strict();
export type LegalDocumentUpdateRequest = z.infer<typeof legalDocumentUpdateRequest>;

/** A version as the admin console lists it; `inForce` marks the newest published one of its kind. */
export const legalDocumentAdminView = z
  .object({
    id: uuid,
    kind: legalDocumentKind,
    version: legalVersion,
    body: z.string(),
    status: legalDocumentStatus,
    inForce: z.boolean(),
    createdByName: z.string(),
    publishedByName: z.string().nullable(),
    publishedAt: isoDateTime.nullable(),
    updatedAt: isoDateTime,
  })
  .strict();
export type LegalDocumentAdminView = z.infer<typeof legalDocumentAdminView>;

/** Every version, newest first, with the versions the apps ask everyone to accept. */
export const legalDocumentAdminList = z
  .object({ items: z.array(legalDocumentAdminView), consentVersions: legalVersions })
  .strict();
export type LegalDocumentAdminList = z.infer<typeof legalDocumentAdminList>;

/** One block of a legal text as the site lays it out. */
export const legalBlock = z.discriminatedUnion("type", [
  z.object({ type: z.literal("heading"), text: z.string() }).strict(),
  z.object({ type: z.literal("paragraph"), text: z.string() }).strict(),
  z.object({ type: z.literal("list"), items: z.array(z.string()) }).strict(),
]);
export type LegalBlock = z.infer<typeof legalBlock>;

/** The version in force of a legal text, as `GET /legal/public/:kind` answers it. */
export const publicLegalDocument = z
  .object({
    kind: legalDocumentKind,
    version: legalVersion,
    publishedAt: isoDateTime,
    blocks: z.array(legalBlock),
  })
  .strict();
export type PublicLegalDocument = z.infer<typeof publicLegalDocument>;

export const legalDocumentKindParam = z.object({ kind: legalDocumentKind });
export type LegalDocumentKindParam = z.infer<typeof legalDocumentKindParam>;

const HEADING = /^#{1,3}\s+/;
const LIST_ITEM = /^[-*]\s+/;

interface BodyReader {
  readonly blocks: LegalBlock[];
  paragraph: string[];
  list: string[];
}

function flush(reader: BodyReader): void {
  if (reader.paragraph.length > 0) {
    reader.blocks.push({ type: "paragraph", text: reader.paragraph.join(" ") });
    reader.paragraph = [];
  }
  if (reader.list.length > 0) {
    reader.blocks.push({ type: "list", items: reader.list });
    reader.list = [];
  }
}

function readLine(reader: BodyReader, raw: string): void {
  const line = raw.trim();
  if (line === "") return flush(reader);
  if (HEADING.test(line)) {
    flush(reader);
    reader.blocks.push({ type: "heading", text: line.replace(HEADING, "") });
    return;
  }
  if (LIST_ITEM.test(line)) {
    if (reader.paragraph.length > 0) flush(reader);
    reader.list.push(line.replace(LIST_ITEM, ""));
    return;
  }
  if (reader.list.length > 0) flush(reader);
  reader.paragraph.push(line);
}

/**
 * Lays a legal text out as blocks: `## ` (or `#`, `###`) starts a heading, `- ` or `* ` a list item,
 * and a blank line ends a paragraph; lines in a paragraph join with a space. The text stays text: the
 * site renders each block as React text, so nothing in a body becomes markup.
 *
 * @example
 * parseLegalBody("## Refunds\nThe subscription is non-refundable.");
 * // [{ type: "heading", text: "Refunds" }, { type: "paragraph", text: "The subscription is non-refundable." }]
 */
export function parseLegalBody(body: string): LegalBlock[] {
  const reader: BodyReader = { blocks: [], paragraph: [], list: [] };
  for (const line of body.split(/\r?\n/)) readLine(reader, line);
  flush(reader);
  return reader.blocks;
}
