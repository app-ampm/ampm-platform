import { z } from "zod";

import { monthsAfter } from "../calendar";
import { storableText, uuid } from "./common";

/*
 * What AMPM has kept long enough (AC-15.8, AC-27.3, D-395): how long each kind is kept, and what is put to a Super Admin
 * once its time is up. Nothing goes by itself (Q8, Q17): a proposal waits for a yes, or is kept longer for a reason.
 */

/** What is proposed: a wedding's identity documents, all its guests, or one enquiry that came to nothing. */
export const retentionKind = z.enum(["identity_documents", "guests", "leads"]);
export type RetentionKind = z.infer<typeof retentionKind>;

/** What the guests' own page tells them: everything else is gone so many months after the wedding. */
export const GUESTS_ARE_TOLD_MONTHS = 12;

/**
 * How long each is kept (`retention.periods`). The first two are never longer than the guests' own page says (30 days after
 * they leave, 12 months after the wedding); a proposal comes some days before, so that a yes can be in time.
 */
export const retentionPolicy = z.object({
  identityDays: z.number().int().min(1).max(30).default(30),
  guestMonths: z.number().int().min(1).max(GUESTS_ARE_TOLD_MONTHS).default(GUESTS_ARE_TOLD_MONTHS),
  leadMonths: z.number().int().min(1).max(60).default(24),
  proposeDaysBefore: z.number().int().min(1).max(21).default(7),
});
export type RetentionPolicy = z.infer<typeof retentionPolicy>;

/**
 * The day by which a wedding's guests go: so many months after it was closed, and never later than the guests were told,
 * which is all that counts while nobody has closed it (D-429).
 *
 * @example
 * guestsGoOn({ dateTo: "2027-02-14", closedOn: "2027-03-01" }, 6); // "2027-09-01"
 * guestsGoOn({ dateTo: "2027-02-14", closedOn: "2027-03-01" }, 12); // "2028-02-14"
 */
export function guestsGoOn(
  { dateTo, closedOn }: { readonly dateTo: string; readonly closedOn: string | null },
  guestMonths: number,
): string {
  const told = monthsAfter(dateTo, GUESTS_ARE_TOLD_MONTHS);
  const counted = closedOn === null ? told : monthsAfter(closedOn, guestMonths);
  return counted < told ? counted : told;
}

/** The most proposals one page shows, and one answer names. */
export const RETENTION_BATCH = 100;
export const RETENTION_REASON_MAX = 300;

/** For how many days something may be kept longer, before it is proposed again. */
export const RETENTION_KEEP_DAYS = [30, 90, 180, 365] as const;

/** What is proposed for one wedding, or one enquiry. */
export const retentionProposal = z.object({
  id: uuid,
  kind: retentionKind,
  /** The wedding's name, or whose enquiry it was. */
  subject: z.string(),
  /** How many documents or guests it is about; one for an enquiry. */
  count: z.number().int().nonnegative(),
  /** The day by which AMPM said it would be gone. */
  goesOn: z.iso.date(),
  isLate: z.boolean(),
  /** Until when somebody kept it, and why; null while it waits for an answer. */
  kept: z.object({ until: z.iso.date(), reason: z.string(), by: z.string().nullable() }).nullable(),
  /** Somebody said yes, and not all of it could be deleted yet: AMPM tries again by itself. */
  isGoing: z.boolean(),
});
export type RetentionProposal = z.infer<typeof retentionProposal>;

/** `GET /admin/retention`: those that wait, the soonest day first, and how long each kind is kept. */
export const retentionProposals = z.object({
  periods: retentionPolicy,
  items: z.array(retentionProposal),
  isMore: z.boolean(),
});
export type RetentionProposals = z.infer<typeof retentionProposals>;

const chosen = z
  .array(uuid)
  .min(1, "Choose at least one")
  .max(RETENTION_BATCH, `Choose at most ${RETENTION_BATCH} at once`)
  .refine((ids) => new Set(ids).size === ids.length, { error: "One is listed twice" });

/** `POST /admin/retention/approve`: the yes to delete them for good. */
export const retentionApproval = z.object({ ids: chosen }).strict();
export type RetentionApproval = z.infer<typeof retentionApproval>;

/** `POST /admin/retention/keep`: they stay so many days more, and why. */
export const retentionKeep = z
  .object({
    ids: chosen,
    days: z.literal(RETENTION_KEEP_DAYS),
    reason: storableText().trim().min(1, "Say why they stay").max(RETENTION_REASON_MAX),
  })
  .strict();
export type RetentionKeep = z.infer<typeof retentionKeep>;

/**
 * What became of one: `cleared` or `kept`; `skipped` when it no longer waits for an answer; `failed` when it could not all
 * be deleted just now. The yes to that one stands, and AMPM tries again by itself.
 */
export const retentionAnswered = z.object({
  id: uuid,
  outcome: z.enum(["cleared", "kept", "skipped", "failed"]),
  count: z.number().int().nonnegative(),
});
export type RetentionAnswered = z.infer<typeof retentionAnswered>;

export const retentionResult = z.object({ items: z.array(retentionAnswered) });
export type RetentionResult = z.infer<typeof retentionResult>;
