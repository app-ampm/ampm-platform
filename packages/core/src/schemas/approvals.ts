import { z } from "zod";

import { indiaDay } from "../dates.js";
import { cursorQuery, isoDateTime, money, page, storableText, uuid } from "./common.js";
import { PROPOSAL_COMMENT_MAX } from "./proposal-comments.js";
import { MAX_WEDDING_REPRESENTATIVES } from "./wedding-people.js";

/*
 * Contracts for approvals (module I, phase 2 slice 2a, D-317): AMPM asks a wedding's family to decide on one
 * exact version of something, and each of them who may approve answers for themselves (CP-35, TW-43). A new
 * version replaces the question. When a family answers on a call, AMPM writes the answer down for the person
 * who gave it, and both sides see that it did.
 */

/**
 * What a family may be asked to decide on (data-model §11). Hotel proposals, vendor proposals and budget lines are in
 * use.
 */
export const approvalRecordType = z.enum([
  "vendor_proposal",
  "hotel_proposal",
  "design_version",
  "menu_version",
  "invitation_version",
  "budget_line",
  "contract",
  "client_request",
]);
export type ApprovalRecordType = z.infer<typeof approvalRecordType>;

/** Where an approval stands (permission-matrix §7, "Approval"). `submitted` waits for the family. */
export const approvalStatus = z.enum([
  "draft",
  "submitted",
  "revision_requested",
  "approved",
  "rejected",
  "superseded",
]);
export type ApprovalStatus = z.infer<typeof approvalStatus>;

/** What one person answers. One no, or one request for changes, settles it for the family at once. */
export const approvalDecision = z.enum(["approved", "revision_requested", "rejected"]);
export type ApprovalDecision = z.infer<typeof approvalDecision>;

/**
 * When a family is asked and reminded, how many of its people must say yes, and what must be settled before
 * a wedding gets ready (`approvals.policy`). Each kind of record has its own count, one unless AMPM sets two
 * (R6, Q5); a slice that adds a kind adds its field here with a default.
 *
 * @example
 * approvalsPolicy.parse({}).answerWithinDays; // 7
 */
export const approvalsPolicy = z.object({
  /** How long a family has to answer when nobody chose a day. */
  answerWithinDays: z.number().int().min(1).max(60).default(7),
  /** How many days before that day we remind them; 0 sends no reminder. */
  remindDaysBefore: z.number().int().min(0).max(14).default(2),
  hotelProposalDecisions: z.number().int().min(1).max(MAX_WEDDING_REPRESENTATIVES).default(1),
  vendorProposalDecisions: z.number().int().min(1).max(MAX_WEDDING_REPRESENTATIVES).default(1),
  budgetLineDecisions: z.number().int().min(1).max(MAX_WEDDING_REPRESENTATIVES).default(1),
  /** The key approvals (permission-matrix §7): a wedding moves on to getting ready once these are in. */
  keyRecordTypes: z.array(approvalRecordType).default(["hotel_proposal"]),
});
export type ApprovalsPolicy = z.infer<typeof approvalsPolicy>;

/**
 * How many people of the family must say yes to a record of this kind.
 *
 * @example
 * requiredDecisions(await config.get("approvals.policy"), "hotel_proposal"); // 1
 */
export function requiredDecisions(policy: ApprovalsPolicy, type: ApprovalRecordType): number {
  switch (type) {
    case "hotel_proposal":
      return policy.hotelProposalDecisions;
    case "vendor_proposal":
      return policy.vendorProposalDecisions;
    case "budget_line":
      return policy.budgetLineDecisions;
    default:
      return 1;
  }
}

const person = z.object({ id: uuid, name: z.string() });

const answerFields = {
  id: uuid,
  /** Whose answer it is, whoever wrote it down. */
  approver: person,
  decision: approvalDecision,
  comment: z.string().nullable(),
  decidedAt: isoDateTime,
  /** AMPM wrote it down for them, after a call or a message. */
  recordedByAmpm: z.boolean(),
};

const approvalFields = {
  id: uuid,
  recordType: approvalRecordType,
  recordId: uuid,
  /** What the record is called: the hotel, for a hotel's proposal. */
  title: z.string(),
  /** The hotel it is about, and where that is: what to draw until there is a photo. Null for anything else. */
  hotel: z.object({ id: uuid, place: z.string() }).nullable(),
  /** A picture of it: the hotel's, for a hotel's proposal; null when it has none a client may see. */
  pictureUrl: z.string().nullable(),
  /** What a yes agrees to pay, for a line of the budget; null for a record that says its own price. */
  amount: money.nullable(),
  /** The record it is worked on through: the enquiry, for a hotel's proposal. */
  opens: z.object({ entityType: z.string(), entityId: uuid }),
  /** The one version this asks about; another version asks again. */
  versionNumber: z.number().int(),
  status: approvalStatus,
  /** Who at AMPM asked. */
  requestedBy: person,
  requestedAt: isoDateTime,
  /** The last day AMPM asked the family to answer by. Nothing closes when it passes. */
  answerBy: z.iso.date(),
  /** How many of the family must say yes. */
  requiredDecisions: z.number().int(),
  /** When the family's answer was settled; null while it waits, or when it never was. */
  decidedAt: isoDateTime.nullable(),
  /** The approval that took its place, for one a newer version replaced. */
  replacedBy: uuid.nullable(),
};

/** One approval as the wedding's own family reads it (CP-35). */
export const clientApproval = z.object({
  ...approvalFields,
  wedding: person,
  answers: z.array(z.object(answerFields)),
  /** The people of the family who may answer. */
  approvers: z.array(person),
  /** Whether the reader may answer it now: they approve for this wedding, and have not answered yet. */
  canDecide: z.boolean(),
});
export type ClientApproval = z.infer<typeof clientApproval>;

export const clientApprovalList = page(clientApproval);
export type ClientApprovalList = z.infer<typeof clientApprovalList>;

const staffAnswer = z.object({
  ...answerFields,
  /** Who at AMPM wrote it down; null when the person answered themselves. */
  recordedBy: person.nullable(),
  /** The message or letter kept with it, opened through a link; null when there is only a note. */
  evidenceDocumentId: uuid.nullable(),
});

/** One approval as the team reads it (TW-43): who asked, who may answer, and who at AMPM wrote what down. */
export const staffApproval = z.object({
  ...approvalFields,
  wedding: person.extend({ code: z.string() }),
  /** When the family was last reminded; null when they have not been. */
  remindedAt: isoDateTime.nullable(),
  answers: z.array(staffAnswer),
  /** The people of the family who may answer, each with whether they have. */
  approvers: z.array(person.extend({ hasAnswered: z.boolean() })),
});
export type StaffApproval = z.infer<typeof staffApproval>;

export const staffApprovalList = page(staffApproval);
export type StaffApprovalList = z.infer<typeof staffApprovalList>;

/** The approval on one hotel proposal, for whoever may read that proposal; null when it needs none. */
export const proposalApproval = z.object({ approval: staffApproval.nullable() });
export type ProposalApproval = z.infer<typeof proposalApproval>;

/**
 * How far an approval is: how many have said yes, of how many who must.
 *
 * @example
 * approvalProgress(approval); // { yes: 1, of: 2 }
 */
export function approvalProgress({
  answers,
  requiredDecisions: of,
}: Pick<ClientApproval | StaffApproval, "requiredDecisions"> & {
  readonly answers: readonly { readonly decision: ApprovalDecision }[];
}): { readonly yes: number; readonly of: number } {
  return { yes: answers.filter(({ decision }) => decision === "approved").length, of };
}

/** How many approvals stand where. One a newer version replaced is counted nowhere: the new one is. */
export const approvalCounts = z.object({
  waiting: z.number().int(),
  approved: z.number().int(),
  changesAsked: z.number().int(),
  declined: z.number().int(),
});
export type ApprovalCounts = z.infer<typeof approvalCounts>;

/**
 * How many of them the family has decided.
 *
 * @example
 * decidedCount({ waiting: 4, approved: 9, changesAsked: 1, declined: 1 }); // 11
 */
export const decidedCount = ({ approved, changesAsked, declined }: ApprovalCounts): number =>
  approved + changesAsked + declined;

/**
 * Where one kind of key approval stands on a wedding: agreed to, still waiting for an answer, answered with
 * no yes yet, or never asked, which holds nothing up (a hotel AMPM already had needs no proposal).
 */
export const keyApprovalState = z.enum(["approved", "waiting", "not_agreed", "not_asked"]);
export type KeyApprovalState = z.infer<typeof keyApprovalState>;

/** What a wedding's family has been asked, counted, and how each kind of key approval stands (TW-43). */
export const weddingApprovalStanding = z.object({
  counts: approvalCounts,
  keys: z.array(z.object({ recordType: approvalRecordType, state: keyApprovalState })),
});
export type WeddingApprovalStanding = z.infer<typeof weddingApprovalStanding>;

/**
 * The kinds of key approval that still hold a wedding back from getting ready; none when it may move on.
 *
 * @example
 * openKeys({ counts, keys: [{ recordType: "hotel_proposal", state: "waiting" }] }).length; // 1
 */
export const openKeys = ({
  keys,
}: Pick<WeddingApprovalStanding, "keys">): WeddingApprovalStanding["keys"] =>
  keys.filter(({ state }) => state === "waiting" || state === "not_agreed");

/**
 * Whether a family can be reminded of this one: not on the day it was asked, nor twice in a day.
 *
 * @example
 * approvals.filter((approval) => canRemind(approval, new Date())).length; // 3
 */
export function canRemind(
  { status, requestedAt, remindedAt }: Pick<StaffApproval, "status" | "requestedAt" | "remindedAt">,
  now: Date,
): boolean {
  const today = indiaDay(now);
  if (status !== "submitted" || indiaDay(new Date(requestedAt)) >= today) return false;
  return remindedAt === null || indiaDay(new Date(remindedAt)) < today;
}

/** How many of the family were reminded. */
export const approvalReminderResult = z.object({ reminded: z.number().int() });
export type ApprovalReminderResult = z.infer<typeof approvalReminderResult>;

/**
 * Which approvals to list: `waiting` for the family, soonest day first; `decided`, those the family answered,
 * newest first; `settled`, those and the ones a new version replaced; everything, newest first, when none is
 * asked for.
 */
export const approvalListState = z.enum(["waiting", "decided", "settled"]);
export type ApprovalListState = z.infer<typeof approvalListState>;

export const approvalListQuery = cursorQuery
  .extend({
    cursor: uuid.optional(),
    state: approvalListState.optional(),
    projectId: uuid.optional(),
    recordType: approvalRecordType.optional(),
    recordId: uuid.optional(),
  })
  .strict();
export type ApprovalListQuery = z.infer<typeof approvalListQuery>;
export type ApprovalListInput = z.input<typeof approvalListQuery>;

const NEEDS_WORDS: Readonly<Partial<Record<ApprovalDecision, string>>> = {
  revision_requested: "Say what should change",
  rejected: "Say why, in a few words",
};

/** Words that go with an answer; none is fine when it is a yes. */
const comment = storableText()
  .max(PROPOSAL_COMMENT_MAX)
  .nullish()
  .transform((text) => text || null);

/** One of the family answers an approval. Anything but a yes says why. */
export const approvalDecisionRequest = z
  .object({ decision: approvalDecision, comment })
  .strict()
  .superRefine((answer, context) => {
    const message = answer.comment ? undefined : NEEDS_WORDS[answer.decision];
    if (message) context.addIssue({ code: "custom", path: ["comment"], message });
  });
export type ApprovalDecisionRequest = z.infer<typeof approvalDecisionRequest>;
export type ApprovalDecisionInput = z.input<typeof approvalDecisionRequest>;

/**
 * What is still missing from an answer AMPM writes down (Q5): anything but a yes says why, and a yes says how
 * it came, in a note or by the message itself. Nothing when it can be kept.
 *
 * @example
 * onBehalfFault({ decision: "approved", comment: "", hasEvidence: true }); // undefined
 */
export function onBehalfFault({
  decision,
  comment: words,
  hasEvidence,
}: {
  readonly decision: ApprovalDecision;
  readonly comment: string | null;
  readonly hasEvidence: boolean;
}): string | undefined {
  if (words?.trim()) return undefined;
  const how = hasEvidence ? undefined : "Write how they told you, or attach their message";
  return NEEDS_WORDS[decision] ?? how;
}

/**
 * AMPM writes down an answer one of the family gave outside the app: whose it is, and a note of how it came
 * or the message itself (Q5: a note or a document; either will do).
 */
export const approvalOnBehalfRequest = z
  .object({
    approverUserId: uuid,
    decision: approvalDecision,
    comment,
    evidenceDocumentId: uuid.optional(),
  })
  .strict()
  .superRefine((answer, context) => {
    const hasEvidence = answer.evidenceDocumentId !== undefined;
    const message = onBehalfFault({ ...answer, hasEvidence });
    if (message) context.addIssue({ code: "custom", path: ["comment"], message });
  });
export type ApprovalOnBehalfRequest = z.infer<typeof approvalOnBehalfRequest>;
export type ApprovalOnBehalfInput = z.input<typeof approvalOnBehalfRequest>;

/** The day the family is asked to answer by, moved. */
export const approvalUpdateRequest = z.object({ answerBy: z.iso.date() }).strict();
export type ApprovalUpdateRequest = z.infer<typeof approvalUpdateRequest>;

/** A file kept with an approval, to name in the answer it proves. */
export const approvalEvidence = z.object({ documentId: uuid });
export type ApprovalEvidence = z.infer<typeof approvalEvidence>;
