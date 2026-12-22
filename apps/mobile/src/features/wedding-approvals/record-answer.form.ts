import {
  MAX_DOCUMENT_UPLOAD_BYTES,
  onBehalfFault,
  type ApprovalDecision,
  type ApprovalOnBehalfInput,
  type StaffApproval,
} from "@ampm/core";
import type { PickedFile } from "@ampm/ui";

import { withoutNul } from "@/features/hotels-admin/hotel-form-fields";

/* What writing an answer down for someone holds, checks and sends (Q5, D-318). No fetching, no rendering. */

export interface AnswerDraft {
  /** Whose answer it is; null until chosen, or while only one of them is left to answer. */
  readonly approverUserId: string | null;
  readonly decision: ApprovalDecision;
  readonly note: string;
  /** Their message or letter. */
  readonly file: PickedFile | null;
  /** The file once it is kept, so that a second try doesn't send it again. */
  readonly documentId: string | null;
}

export const EMPTY_ANSWER: AnswerDraft = {
  approverUserId: null,
  decision: "approved",
  note: "",
  file: null,
  documentId: null,
};

export type AnswerField = "approval" | "who" | "note" | "file";
export type AnswerErrors = Readonly<Record<AnswerField, string | undefined>>;

/** The fields that can be wrong, in the order the sheet shows them, with their labels. */
export const ANSWER_FIELD_LABELS: Readonly<Record<AnswerField, string>> = {
  approval: "What they answered",
  who: "Whose answer",
  note: "The note",
  file: "Their message",
};
export const ANSWER_FIELD_ORDER: readonly AnswerField[] = ["approval", "who", "note", "file"];

/** What the note is for, by what they said. */
export const NOTE_WORDS: Readonly<
  Record<ApprovalDecision, { readonly label: string; readonly placeholder: string }>
> = {
  approved: { label: "How they told you", placeholder: "e.g. On a call, 22 Dec at noon" },
  revision_requested: {
    label: "What should change",
    placeholder: "e.g. Sixty rooms instead of eighty",
  },
  rejected: { label: "Why not", placeholder: "e.g. Too far from the airport" },
};

type Person = StaffApproval["approvers"][number];

/** Those of the family who have not answered yet. */
export const leftToAnswer = (approval: StaffApproval | null): readonly Person[] =>
  approval?.approvers.filter(({ hasAnswered }) => !hasAnswered) ?? [];

/** Whose answer the draft is: the one chosen, or the only one left. */
export function answeredFor(draft: AnswerDraft, left: readonly Person[]): Person | null {
  const chosen = left.find(({ id }) => id === draft.approverUserId);
  return chosen ?? (left.length === 1 ? (left[0] ?? null) : null);
}

const LIMIT_MB = MAX_DOCUMENT_UPLOAD_BYTES / (1024 * 1024);

export function checkAnswer(draft: AnswerDraft, approval: StaffApproval | null): AnswerErrors {
  const { decision, note, file } = draft;
  const isTooBig = file !== null && file.sizeBytes > MAX_DOCUMENT_UPLOAD_BYTES;
  const who = answeredFor(draft, leftToAnswer(approval));
  return {
    approval: approval ? undefined : "Choose what they answered",
    who: approval && !who ? "Choose who told you" : undefined,
    note: onBehalfFault({ decision, comment: withoutNul(note), hasEvidence: file !== null }),
    file: isTooBig ? `Choose a file under ${LIMIT_MB} MB` : undefined,
  };
}

/** What is sent once the draft has passed its checks. */
export function answerBody(
  { decision, note }: AnswerDraft,
  approverUserId: string,
  documentId: string | null,
): ApprovalOnBehalfInput {
  const comment = withoutNul(note).trim() || null;
  return {
    approverUserId,
    decision,
    comment,
    ...(documentId ? { evidenceDocumentId: documentId } : {}),
  };
}

const given = (name: string): string => name.trim().split(/\s+/)[0] ?? name;

/** Their first name as an owner: "Rhea’s". */
const whose = (person: Person | null): string => (person ? `${given(person.name)}’s` : "their");

/**
 * The button that writes it down, which says what it records: it can't be taken back.
 *
 * @example
 * recordLabel("approved", rhea); // "Record Rhea’s yes"
 */
export function recordLabel(decision: ApprovalDecision, person: Person | null): string {
  if (decision === "approved") return `Record ${whose(person)} yes`;
  if (decision === "rejected") return `Record ${whose(person)} no`;
  return `Record ${whose(person)} changes`;
}

/** The toast once it is written down. */
export function recordedWords(decision: ApprovalDecision, person: Person): string {
  if (decision === "approved") return `${whose(person)} yes is written down`;
  if (decision === "rejected") return `${whose(person)} no is written down`;
  return `${whose(person)} changes are written down`;
}
