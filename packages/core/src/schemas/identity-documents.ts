import { z } from "zod";

import { isoDateTime, optionalText, storableText, uuid } from "./common";
import { documentLinkView } from "./documents";

/*
 * The identity documents of a wedding's guests (AC-10.9, D-392), RESTRICTED-IDENTITY: asked for only where a wedding
 * needs them, kept in a store of their own, and opened by few people, each time on the record. What is listed of one says
 * only that it is there; its number's last letters, its country and its day come with the opening. AMPM never takes an
 * Aadhaar card, and never keeps a whole number of any document (A-8).
 */

/** What a guest may prove who they are with. Keep in step with Prisma's `IdentityDocumentKind`. */
export const identityDocumentKind = z.enum(["passport", "voter_id", "driving_licence", "other"]);
export type IdentityDocumentKind = z.infer<typeof identityDocumentKind>;

/** What sending one is refused with. */
export const IDENTITY_ERRORS = {
  aadhaar:
    "AMPM never takes an Aadhaar card. Send a passport, a voter ID or a driving licence instead.",
  kind: "Choose what kind of document it is",
  otherName: "Say what kind of document it is",
  reference: "Give only the last four letters or numbers, never the whole number",
  expired: "This document is out of date. Send one that is still valid.",
  consent: "We may only keep it if they agree",
  reason: "Say why you need to open it",
  noStore: "AMPM has no safe place for identity documents yet, so no wedding can ask for them",
} as const;

const AADHAAR = /\ba+dh?a+r|आधार|\buidai\b/i;

/**
 * Whether somebody calls a document an Aadhaar card, however they spell it.
 *
 * @example
 * isAadhaar("Adhar card"); // true
 */
export const isAadhaar = (words: string): boolean => AADHAAR.test(words);

const named = (max: number) =>
  optionalText(max).refine((words) => words === null || !isAadhaar(words), IDENTITY_ERRORS.aadhaar);

/** What is said of a document before its picture is sent. */
export const identityDocumentRequest = z
  .object({
    kind: storableText()
      .refine((kind) => !isAadhaar(kind), IDENTITY_ERRORS.aadhaar)
      .pipe(identityDocumentKind),
    /** What it is, of a kind AMPM has no name for. */
    otherName: named(60),
    /** The last four of its number. */
    reference: storableText()
      .toUpperCase()
      .regex(/^[A-Z0-9]{4}$/, IDENTITY_ERRORS.reference),
    issuingCountry: optionalText(60),
    expiresOn: z.iso.date().nullable(),
    /** The guest agreed that AMPM keeps it. */
    hasConsent: z.literal(true, IDENTITY_ERRORS.consent),
  })
  .strict()
  .refine(({ kind, otherName }) => kind !== "other" || otherName !== null, {
    path: ["otherName"],
    message: IDENTITY_ERRORS.otherName,
  })
  .transform(({ otherName, ...sent }) => ({
    ...sent,
    otherName: sent.kind === "other" ? otherName : null,
  }));
export type IdentityDocumentRequest = z.infer<typeof identityDocumentRequest>;
export type IdentityDocumentInput = z.input<typeof identityDocumentRequest>;

/** One that was said to be on its way: its picture goes to this id. */
export const identityDocumentStarted = z.object({ id: uuid });
export type IdentityDocumentStarted = z.infer<typeof identityDocumentStarted>;

/**
 * Why somebody may open one (permission-matrix P-5): the permission was given to them for this wedding, the guest is
 * checking in, or they are the Super Admin, who says why.
 */
export const identityWay = z.enum(["granted", "check_in", "break_glass"]);
export type IdentityWay = z.infer<typeof identityWay>;

/** That a guest's document is there. */
export const identityDocument = z.object({
  id: uuid,
  guestId: uuid,
  kind: identityDocumentKind,
  otherName: z.string().nullable(),
  sentBy: z.enum(["guest", "team"]),
  sentAt: isoDateTime,
  way: identityWay,
  /** Whether the reader says why before it opens; from an API older than the field, `way` alone tells. */
  asksWhy: z.boolean().default(false),
});
export type IdentityDocument = z.infer<typeof identityDocument>;

/** Whose of a household AMPM holds, as far as the reader may open them today. */
export const householdIdentity = z.object({
  /** The wedding asks its guests for one. */
  isAsked: z.boolean(),
  /** The reader may add one. */
  canAdd: z.boolean(),
  items: z.array(identityDocument),
});
export type HouseholdIdentity = z.infer<typeof householdIdentity>;

/** Opening one, with why when it is asked for (`asksWhy`). */
export const identityOpenRequest = z.object({ reason: optionalText(200) }).strict();
export type IdentityOpenRequest = z.infer<typeof identityOpenRequest>;

/** One that was opened: what is kept of it, and a link to its picture that works once. */
export const openedIdentityDocument = z.object({
  reference: z.string(),
  issuingCountry: z.string().nullable(),
  expiresOn: z.iso.date().nullable(),
  /** A picture to show; else a PDF to open. */
  isPicture: z.boolean(),
  link: documentLinkView,
});
export type OpenedIdentityDocument = z.infer<typeof openedIdentityDocument>;
