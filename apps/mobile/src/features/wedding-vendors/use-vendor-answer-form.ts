import { useAddVendorEvidence, useRecordVendorAnswer } from "@ampm/api-client";
import type { VendorDecision, VendorOptionItem } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useChooseMessage, useKeepMessage } from "@/features/wedding-approvals/use-family-message";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  answeredBy,
  checkVendorAnswer,
  emptyVendorAnswer,
  VENDOR_ANSWER_LABELS,
  VENDOR_ANSWER_ORDER,
  vendorAnswerBody,
  vendorAnswerLabel,
  vendorAnswerSaid,
  type Approver,
} from "./vendor-answer.form";

export interface VendorAnswerProps {
  readonly projectId: string;
  readonly option: VendorOptionItem;
  /** What this person may write down now. */
  readonly decisions: readonly VendorDecision[];
  /** Those of the family who can answer. */
  readonly approvers: readonly Approver[];
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/**
 * Writing down what one of the family said of a vendor (AC-08.4): the draft, its checks, and the save, which keeps
 * their message first and then names it in the answer. A refused answer leaves the sheet open with the file already
 * kept.
 *
 *   const form = useVendorAnswerForm({ projectId, option, decisions, approvers, isOpen, onClose });
 */
export function useVendorAnswerForm(props: VendorAnswerProps) {
  const { projectId, option, approvers, isOpen, onClose } = props;
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(
    isOpen,
    null,
    emptyVendorAnswer,
  );
  const message = useKeepMessage(useAddVendorEvidence(projectId, option.id), patch);
  const record = useRecordVendorAnswer(projectId, option.id);
  const change = useSheetChange(onClose);
  const { blocked, fieldRef } = useBlockedSave(VENDOR_ANSWER_LABELS, VENDOR_ANSWER_ORDER);
  const { decision } = draft;
  const person = answeredBy(draft, approvers);
  const isPending = message.isPending || record.isPending;
  const submit = (): void => {
    if (isPending) return;
    const errors = checkVendorAnswer(draft, approvers);
    setShowErrors(hasErrors(errors));
    if (blocked(errors) || !person || !decision) return;
    const said = { title: vendorAnswerSaid(decision, person), tone: "success" } as const;
    message.kept(draft, (evidence) =>
      change(record, vendorAnswerBody(draft, decision, person.id, evidence), () => said),
    );
  };
  return {
    draft,
    patch,
    errors: showErrors ? checkVendorAnswer(draft, approvers) : null,
    fieldRef,
    chooseFile: useChooseMessage(patch),
    submitLabel: vendorAnswerLabel(decision, person),
    isPending,
    submit,
  };
}

export type VendorAnswerForm = ReturnType<typeof useVendorAnswerForm>;
