import {
  MAX_DOCUMENT_UPLOAD_BYTES,
  VENDOR_EVIDENCE_REFUSAL,
  type VendorDecision,
  type VendorDecisionOnBehalfInput,
  type WeddingVendors,
} from "@ampm/core";
import type { PickedFile } from "@ampm/ui";

import { textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";

/*
 * What writing down a family's answer about a vendor holds, checks and sends (AC-08.4, P-9, D-330). No fetching, no
 * rendering.
 */

export type Approver = WeddingVendors["approvers"][number];

export interface VendorAnswerDraft {
  /** Null until it is chosen. */
  readonly decision: VendorDecision | null;
  /** Whose answer it is; null until chosen, or while only one of them approves. */
  readonly decidedBy: string | null;
  readonly note: string;
  /** Their message or letter. */
  readonly file: PickedFile | null;
  readonly documentId: string | null;
}

export const emptyVendorAnswer = (): VendorAnswerDraft => ({
  decision: null,
  decidedBy: null,
  note: "",
  file: null,
  documentId: null,
});

/** The fields that can be wrong, in the order the sheet shows them, with their labels. */
export const VENDOR_ANSWER_LABELS = {
  decision: "What they said",
  who: "Whose answer",
  note: "How they told you",
  file: "Their message",
} as const;
export type VendorAnswerField = keyof typeof VENDOR_ANSWER_LABELS;
export const VENDOR_ANSWER_ORDER = Object.keys(
  VENDOR_ANSWER_LABELS,
) as readonly VendorAnswerField[];
export type VendorAnswerErrors = Readonly<Record<VendorAnswerField, string | undefined>>;

interface DecisionWords {
  readonly label: string;
  readonly description: string;
  /** After their name on the button: "Record Rhea’s yes". */
  readonly noun: string;
}

const WORDS: Readonly<Record<VendorDecision, DecisionWords>> = {
  interested: {
    label: "They’re interested",
    description: "They want to know more, and haven’t decided",
    noun: "interest",
  },
  shortlisted: {
    label: "It’s on their shortlist",
    description: "They’re choosing between a few",
    noun: "shortlist",
  },
  selected: {
    label: "They choose it",
    description: "AMPM goes ahead and agrees the contract",
    noun: "yes",
  },
  declined: { label: "Not this one", description: "It comes off their list", noun: "no" },
};

/** These answers as a list's choices, each with what it means. */
export const answerChoices = (decisions: readonly VendorDecision[]) =>
  decisions.map((value) => ({
    value,
    label: WORDS[value].label,
    description: WORDS[value].description,
  }));

/** Whose answer the draft is: the one chosen, or the only one who approves. */
export function answeredBy(
  { decidedBy }: Pick<VendorAnswerDraft, "decidedBy">,
  approvers: readonly Approver[],
): Approver | null {
  const chosen = approvers.find(({ id }) => id === decidedBy);
  return chosen ?? (approvers.length === 1 ? (approvers[0] ?? null) : null);
}

const LIMIT_MB = MAX_DOCUMENT_UPLOAD_BYTES / (1024 * 1024);

export function checkVendorAnswer(
  draft: VendorAnswerDraft,
  approvers: readonly Approver[],
): VendorAnswerErrors {
  const { decision, note, file } = draft;
  const hasNote = textOrNull(withoutNul(note)) !== null;
  const isTooBig = file !== null && file.sizeBytes > MAX_DOCUMENT_UPLOAD_BYTES;
  return {
    decision: decision ? undefined : "Choose what they said",
    who: answeredBy(draft, approvers) ? undefined : "Choose who told you",
    note: hasNote || file ? undefined : VENDOR_EVIDENCE_REFUSAL,
    file: isTooBig ? `Choose a file under ${LIMIT_MB} MB` : undefined,
  };
}

/** What is sent once the draft has passed its checks. */
export const vendorAnswerBody = (
  { note }: Pick<VendorAnswerDraft, "note">,
  decision: VendorDecision,
  decidedBy: string,
  documentId: string | null,
): VendorDecisionOnBehalfInput => ({
  decision,
  decidedBy,
  comment: textOrNull(withoutNul(note)),
  ...(documentId ? { evidenceDocumentId: documentId } : {}),
});

/** Their first name as an owner: "Rhea’s"; "their" until it is known whose answer it is. */
const whose = (person: Approver | null): string =>
  person ? `${person.name.trim().split(/\s+/)[0] ?? person.name}’s` : "their";

/**
 * The button that writes it down, which says what it records: a yes and a no can't be taken back.
 *
 * @example
 * vendorAnswerLabel("selected", rhea); // "Record Rhea’s yes"
 */
export const vendorAnswerLabel = (
  decision: VendorDecision | null,
  person: Approver | null,
): string => `Record ${whose(person)} ${decision ? WORDS[decision].noun : "answer"}`;

/** The toast once it is written down. */
export const vendorAnswerSaid = (decision: VendorDecision, person: Approver): string =>
  `${whose(person)} ${WORDS[decision].noun} is written down`;
