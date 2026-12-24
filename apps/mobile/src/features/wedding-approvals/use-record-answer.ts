import { useAddApprovalEvidence, useRecordApprovalAnswer } from "@ampm/api-client";
import type { StaffApproval } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import {
  useBlockedSave,
  useSheetDraft,
  type BlockedSave,
} from "@/features/hotels-admin/use-sheet-form";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  ANSWER_FIELD_LABELS,
  ANSWER_FIELD_ORDER,
  answerBody,
  answeredFor,
  checkAnswer,
  EMPTY_ANSWER,
  leftToAnswer,
  recordedWords,
  recordLabel,
  type AnswerDraft,
  type AnswerErrors,
  type AnswerField,
} from "./record-answer.form";
import { useChooseMessage, useKeepMessage } from "./use-family-message";

export interface RecordAnswerTarget {
  /** What they answered; null until it is chosen. */
  readonly approval: StaffApproval | null;
  readonly open: boolean;
  readonly onClose: () => void;
}

export interface RecordAnswerForm extends Pick<BlockedSave<AnswerField>, "fieldRef"> {
  readonly draft: AnswerDraft;
  readonly patch: (next: Partial<AnswerDraft>) => void;
  /** None until a save has been blocked by the checks. */
  readonly errors: Partial<AnswerErrors>;
  /** Those of the family who have not answered yet. */
  readonly left: ReturnType<typeof leftToAnswer>;
  /** Opens the file dialog for their message. */
  readonly chooseFile: () => void;
  /** What the button records: "Record Rhea’s yes". */
  readonly submitLabel: string;
  readonly isPending: boolean;
  readonly submit: () => void;
}

const emptyAnswer = (): AnswerDraft => EMPTY_ANSWER;
const UNCHOSEN = { id: "", recordId: "" };

/**
 * Writing down an answer one of the family gave on a call or in a message (AC-06.6): the draft, its checks,
 * and the save, which keeps their message first and then names it in the answer. A refused answer leaves the
 * sheet open with the file already kept.
 *
 *   const form = useRecordAnswer({ approval, open, onClose });
 */
export function useRecordAnswer({ approval, open, onClose }: RecordAnswerTarget): RecordAnswerForm {
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(open, null, emptyAnswer);
  const message = useKeepMessage(useAddApprovalEvidence(approval?.id ?? ""), patch);
  const record = useRecordApprovalAnswer(approval ?? UNCHOSEN);
  const change = useSheetChange(onClose);
  const { blocked, fieldRef } = useBlockedSave(ANSWER_FIELD_LABELS, ANSWER_FIELD_ORDER);
  const chooseFile = useChooseMessage(patch);
  const left = leftToAnswer(approval);
  const person = answeredFor(draft, left);
  const isPending = message.isPending || record.isPending;

  const submit = (): void => {
    if (isPending) return;
    const errors = checkAnswer(draft, approval);
    setShowErrors(hasErrors(errors));
    if (blocked(errors) || !person) return;
    const said = { title: recordedWords(draft.decision, person), tone: "success" } as const;
    message.kept(draft, (evidence) =>
      change(record, answerBody(draft, person.id, evidence), () => said),
    );
  };
  const errors = showErrors ? checkAnswer(draft, approval) : {};
  const submitLabel = recordLabel(draft.decision, person);
  return { draft, patch, errors, fieldRef, left, chooseFile, submitLabel, isPending, submit };
}
