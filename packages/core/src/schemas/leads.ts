import { z } from "zod";

import { cursorQuery, isoDateTime, page, uuid } from "./common.js";
import { leadQuestionnaireResponse } from "./lead-questionnaire.js";

/*
 * Contracts for lead capture (Module B CRM, feature 8.1): the public enquiry form (PUB-06), the Sales
 * lead workspace (TW-10/TW-11) and the funnel report. Every lead field is INTERNAL — no lead is ever
 * serialised to a client, guest or demo principal (permission-matrix §4), so there is one staff-facing
 * view and no client view. The enquiry request is the only public surface; it is written by the system
 * principal, with consent and the privacy-notice version captured where the data enters (security.md).
 */

export const leadStatus = z.enum([
  "new",
  "contacted",
  "introduction_shared",
  "demo_offered",
  "demo_accessed",
  "follow_up",
  "converted",
  "closed",
]);
export type LeadStatus = z.infer<typeof leadStatus>;

export const contactPreference = z.enum(["phone", "whatsapp", "email"]);
export type ContactPreference = z.infer<typeof contactPreference>;

/**
 * Where the code went that a lead typed back (D-442). One code goes to every address they gave, so with both given it
 * proves one of the two and never says which: `either`.
 */
export const contactProof = z.enum(["mobile", "email", "either"]);
export type ContactProof = z.infer<typeof contactProof>;

export const leadActivityType = z.enum([
  "call",
  "email",
  "whatsapp",
  "meeting",
  "consultation",
  "demo",
  "questionnaire",
  "call_request",
  "note",
]);
export type LeadActivityType = z.infer<typeof leadActivityType>;

/**
 * A phone number of any country, normalised to E.164 with an Indian (+91) default (AC-01.3): a bare ten-digit
 * number, a leading zero, or a `91`/`+91` prefix all resolve to `+91XXXXXXXXXX`; anything else must already be
 * a valid E.164 string, which `phoneOf` makes of a number typed beside a chosen country. Pure, so it runs on the
 * public form and in the API alike.
 */
export const indianPhone = z
  .string()
  .trim()
  .transform((value) => {
    const compact = value.replace(/[\s()-]/g, "");
    const digits = compact.replace(/\D/g, "");
    if (/^\+\d{8,15}$/.test(compact) && !compact.startsWith("+0")) return compact;
    if (digits.length === 10) return `+91${digits}`;
    if (digits.length === 11 && digits.startsWith("0")) return `+91${digits.slice(1)}`;
    if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
    return compact;
  })
  .refine((value) => /^\+(91\d{10}|(?!91)[1-9]\d{7,14})$/.test(value), {
    message: "Enter a valid phone number",
  });

const TOO_LONG = "This is too long; keep it under 250 characters";

// The public forms print these messages as they are, so each one is a plain sentence (never Zod's own).
const personName = (missing: string) => z.string().trim().min(1, missing).max(255, TOO_LONG);
const ownName = personName("Enter your name");
const enquiryName = personName("Enter the name");
const EMAIL_MESSAGE = "Enter a full email address, such as name@email.com";
/** An email address as the public forms and the sign-in take it: trimmed and lower-case, as it is stored. */
export const emailAddress = z
  .string(EMAIL_MESSAGE)
  .trim()
  .toLowerCase()
  .email(EMAIL_MESSAGE)
  .max(255, TOO_LONG);
const requirements = z.string().max(10_000, "This is too long; keep it under 10,000 characters");
const destinationText = z.string().trim().max(255, TOO_LONG);
const GUESTS_MESSAGE = "Enter a whole number, such as 250";
const guestEstimate = z
  .number(GUESTS_MESSAGE)
  .int(GUESTS_MESSAGE)
  .min(0, GUESTS_MESSAGE)
  .max(100_000, "Enter 100,000 or fewer");

/** The shared enquiry fields PUB-06 and a manual lead both carry (everything but who owns/sources it). */
const enquiryFields = {
  email: emailAddress.optional(),
  phone: indianPhone.optional(),
  contactPreference: contactPreference.optional(),
  tentativeDateFrom: z.iso.date().optional(),
  tentativeDateTo: z.iso.date().optional(),
  destinationId: uuid.optional(),
  destinationText: destinationText.optional(),
  guestEstimate: guestEstimate.optional(),
  requirements: requirements.optional(),
  requestedDemo: z.boolean().optional(),
};

// A lead made by hand needs an email or a phone, and tentative dates must not run backwards. Chained refines
// so each failing field is named independently; `datesOk` reads an unknown-keyed record to stay reusable.
const hasContact = (v: { email?: string | undefined; phone?: string | undefined }) =>
  Boolean(v.email || v.phone);
const datesOk = (v: {
  tentativeDateFrom?: string | undefined;
  tentativeDateTo?: string | undefined;
}) => !v.tentativeDateFrom || !v.tentativeDateTo || v.tentativeDateTo >= v.tentativeDateFrom;

/**
 * The public enquiry (PUB-06). The email is required and the mobile is not (AC-01.3): it is the one address a
 * code always reaches. `source` is an optional campaign key; the API resolves it against the
 * active lead sources and falls back to `website`. No owner — Sales assigns one later.
 */
export const leadEnquiryRequest = z
  .object({
    name: ownName,
    source: z.string().trim().max(64).optional(),
    consentMarketing: z.boolean().default(false),
    /** The bot-check (CAPTCHA) token the public form carries; verified server-side, never stored. */
    botToken: z.string().max(4096).optional(),
    ...enquiryFields,
    email: emailAddress,
  })
  .refine(datesOk, { message: "The end date is before the start date", path: ["tentativeDateTo"] });
export type LeadEnquiryRequest = z.infer<typeof leadEnquiryRequest>;

/** PUB-09 confirmation: nothing echoed back beyond the first name (AC-01.1). */
export const leadEnquiryResponse = z.object({ firstName: z.string() });
export type LeadEnquiryResponse = z.infer<typeof leadEnquiryResponse>;

/**
 * The lead source an access-help request (AUTH-04) files under (D-230): Sales follow it up as a lead,
 * and the lead funnel leaves it out, since the people asking are often clients or lapsed demos who
 * cannot sign in, not prospects. Never a campaign key on the public enquiry.
 */
export const ACCESS_HELP_SOURCE_KEY = "access_help";

/**
 * AUTH-04 "Need access? Contact AMPM", from either sign-in screen: who is asking, an email to answer
 * them at, and what they need. Bot-checked; the answer is the same whoever asks (no account is created,
 * and nothing says whether one exists).
 */
export const accessHelpRequest = z
  .object({
    name: ownName,
    email: emailAddress,
    message: z
      .string()
      .trim()
      .min(1, "Tell us what happens when you sign in")
      .max(2000, "This is too long; keep it under 2,000 characters"),
    /** The bot-check token; verified server-side, never stored. */
    botToken: z.string().max(4096).optional(),
  })
  .strict();
export type AccessHelpRequest = z.infer<typeof accessHelpRequest>;

/** The neutral receipt: the same for everyone, so it reveals nothing about existing accounts. */
export const accessHelpResponse = z.object({ received: z.literal(true) }).strict();
export type AccessHelpResponse = z.infer<typeof accessHelpResponse>;

/** A lead created by hand in the workspace (a call, an Instagram DM): source is explicit (AC-01.4). */
export const leadCreateRequest = z
  .object({
    name: enquiryName,
    source: z.string().trim().min(1).max(64),
    consentMarketing: z.boolean().default(false),
    ownerUserId: uuid.optional(),
    ...enquiryFields,
  })
  .refine(hasContact, { message: "Give an email or a phone number", path: ["email"] })
  .refine(hasContact, { message: "Give an email or a phone number", path: ["phone"] })
  .refine(datesOk, { message: "The end date is before the start date", path: ["tentativeDateTo"] });
export type LeadCreateRequest = z.infer<typeof leadCreateRequest>;

/** Edit a lead in the workspace; an absent field is left unchanged. A converted lead is read-only. */
export const leadUpdateRequest = z
  .object({
    name: enquiryName.optional(),
    email: emailAddress.nullish(),
    phone: indianPhone.nullish(),
    contactPreference: contactPreference.nullish(),
    tentativeDateFrom: z.iso.date().nullish(),
    tentativeDateTo: z.iso.date().nullish(),
    destinationId: uuid.nullish(),
    destinationText: destinationText.nullish(),
    guestEstimate: guestEstimate.nullish(),
    requirements: requirements.nullish(),
    status: leadStatus.optional(),
    ownerUserId: uuid.nullish(),
    closedReason: z.string().trim().max(255).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Give at least one field to change",
  });
export type LeadUpdateRequest = z.infer<typeof leadUpdateRequest>;

/** Assign (or clear) a lead's owner from the board. */
export const leadAssignRequest = z.object({ ownerUserId: uuid.nullable() });
export type LeadAssignRequest = z.infer<typeof leadAssignRequest>;

/**
 * Bulk assign (TW-10, AC-01.4, D-234): one owner, or none, for up to 100 leads at once. All or nothing:
 * a lead that cannot take the change (closed, converted, or past new and losing its owner) refuses the
 * whole batch, named in the error.
 */
export const leadBulkAssignRequest = z
  .object({
    leadIds: z.array(uuid).min(1).max(100),
    ownerUserId: uuid.nullable(),
  })
  .strict()
  .refine((value) => new Set(value.leadIds).size === value.leadIds.length, {
    message: "Each lead once",
    path: ["leadIds"],
  });
export type LeadBulkAssignRequest = z.infer<typeof leadBulkAssignRequest>;

export const leadBulkAssignResponse = z.object({ assigned: z.number().int().min(0) }).strict();
export type LeadBulkAssignResponse = z.infer<typeof leadBulkAssignResponse>;

/** An active lead source, for the New lead form and the pipeline's source filter. */
export const leadSourceView = z.object({ sourceKey: z.string(), name: z.string() }).strict();
export type LeadSourceView = z.infer<typeof leadSourceView>;

export const leadSourceList = z.object({ items: z.array(leadSourceView) }).strict();
export type LeadSourceList = z.infer<typeof leadSourceList>;

/** Merge a duplicate into a survivor the Sales user picks; the duplicate closes as `merged` (AC-01.6). */
export const leadMergeRequest = z.object({ survivorLeadId: uuid });
export type LeadMergeRequest = z.infer<typeof leadMergeRequest>;

/** Add an activity to a lead's timeline; `nextFollowUpAt` schedules the reminder (AC-01.5). */
export const leadActivityCreateRequest = z
  .object({
    activityType: leadActivityType,
    occurredAt: isoDateTime.optional(),
    summary: z.string().trim().max(10_000).optional(),
    /** The filled questionnaire (D-234): required for, and only for, a `questionnaire` activity. */
    questionnaireJson: leadQuestionnaireResponse.optional(),
    nextFollowUpAt: isoDateTime.optional(),
  })
  .refine(
    (value) => (value.activityType === "questionnaire") === (value.questionnaireJson !== undefined),
    {
      message: "A questionnaire activity carries its answers, and only a questionnaire does",
      path: ["questionnaireJson"],
    },
  );
export type LeadActivityCreateRequest = z.infer<typeof leadActivityCreateRequest>;

/** One activity on the lead timeline (staff view). */
export const leadActivityView = z.object({
  id: uuid,
  leadId: uuid,
  activityType: leadActivityType,
  occurredAt: isoDateTime,
  userId: uuid,
  summary: z.string().nullable(),
  questionnaireJson: z.unknown(),
  nextFollowUpAt: isoDateTime.nullable(),
  createdAt: isoDateTime,
});
export type LeadActivityView = z.infer<typeof leadActivityView>;

/** A lead as the Sales workspace shows it (INTERNAL: never serialised to a client/guest/demo). */
export const leadView = z.object({
  id: uuid,
  status: leadStatus,
  name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  contactPreference: contactPreference.nullable(),
  tentativeDateFrom: z.iso.date().nullable(),
  tentativeDateTo: z.iso.date().nullable(),
  destinationId: uuid.nullable(),
  destinationText: z.string().nullable(),
  guestEstimate: z.number().int().nullable(),
  requirements: z.string().nullable(),
  source: z.object({ sourceKey: z.string(), name: z.string() }),
  consentMarketing: z.boolean(),
  consentAt: isoDateTime.nullable(),
  consentNoticeVersion: z.string().nullable(),
  requestedDemo: z.boolean(),
  /** When a code sent to them came back right, and where it had been sent; null until then (D-442). */
  contactConfirmedAt: isoDateTime.nullable().default(null),
  contactConfirmedBy: contactProof.nullable().default(null),
  ownerUserId: uuid.nullable(),
  ownerName: z.string().nullable(),
  convertedAccountId: uuid.nullable(),
  convertedAt: isoDateTime.nullable(),
  closedReason: z.string().nullable(),
  duplicateOfLeadId: uuid.nullable(),
  nextFollowUpAt: isoDateTime.nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type LeadView = z.infer<typeof leadView>;

/** List/filter the pipeline (TW-10). Cursor-paginated by lead id; `source` filters by source key, `q`
 *  searches. The cursor is a UUID, validated at the edge so a malformed cursor is a 400, not a 500.
 *  `unassigned` keeps the leads nobody owns; `weddingFrom`/`weddingTo` keep the leads whose tentative
 *  wedding dates overlap the range (a lead without dates is left out while either is set, D-234). */
export const leadListQuery = cursorQuery
  .extend({
    cursor: uuid.optional(),
    status: leadStatus.optional(),
    ownerUserId: uuid.optional(),
    unassigned: z.literal("true").optional(),
    source: z.string().trim().max(64).optional(),
    destinationId: uuid.optional(),
    weddingFrom: z.iso.date().optional(),
    weddingTo: z.iso.date().optional(),
    q: z.string().trim().max(255).optional(),
  })
  .refine((value) => !(value.ownerUserId && value.unassigned), {
    message: "Choose an owner or unassigned, not both",
    path: ["unassigned"],
  })
  .refine(
    (value) => !value.weddingFrom || !value.weddingTo || value.weddingTo >= value.weddingFrom,
    {
      message: "The end date is before the start date",
      path: ["weddingTo"],
    },
  );
export type LeadListQuery = z.infer<typeof leadListQuery>;

export const leadPage = page(leadView);
export type LeadPage = z.infer<typeof leadPage>;

export const leadActivityList = z.object({ items: z.array(leadActivityView) });
export type LeadActivityList = z.infer<typeof leadActivityList>;

/** The lead funnel report (TW-83, AC-01.7): counts by status and by source over an optional window. */
export const leadFunnelQuery = z.object({
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});
export type LeadFunnelQuery = z.infer<typeof leadFunnelQuery>;

export const leadFunnelView = z.object({
  total: z.number().int(),
  byStatus: z.array(z.object({ status: leadStatus, count: z.number().int() })),
  bySource: z.array(z.object({ sourceKey: z.string(), name: z.string(), count: z.number().int() })),
});
export type LeadFunnelView = z.infer<typeof leadFunnelView>;
