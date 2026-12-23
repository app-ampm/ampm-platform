import { useMoveContract } from "@ampm/api-client";
import { indiaDay, isIsoDate, type ContractMoveRequest, type WeddingContract } from "@ampm/core";
import { ConfirmSheet, DateInput, Input } from "@ampm/ui";

import { hasErrors, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { contractMoveWords, type ContractMove } from "./contract-moves";

const REASON_MAX = 1000;

interface MoveDraft {
  readonly day: string;
  readonly reason: string;
}

const newDraft = (): MoveDraft => ({ day: indiaDay(new Date()), reason: "" });

/** What is wrong with what this move asks for: the day it was signed, or why it ends. */
function checkMove(to: ContractMove, { day, reason }: MoveDraft) {
  const isAhead = isIsoDate(day) && day > indiaDay(new Date());
  const dayFault = isAhead ? "That day is still to come" : "Choose the day it was signed";
  const isDayFine = isIsoDate(day) && !isAhead;
  const hasReason = textOrNull(withoutNul(reason)) !== null;
  return {
    day: to === "signed" && !isDayFine ? dayFault : undefined,
    reason: to === "terminated" && !hasReason ? "Say why it ends" : undefined,
  };
}

function moveBody(to: ContractMove, { day, reason }: MoveDraft): ContractMoveRequest {
  if (to === "signed") return { to, signedAt: day };
  if (to === "terminated") return { to, reason: withoutNul(reason).trim() };
  return { to };
}

export interface ContractMoveSheetProps {
  readonly projectId: string;
  readonly contract: WeddingContract;
  /** Where it is moved to; null while the sheet is closed. */
  readonly to: ContractMove | null;
  readonly onClose: () => void;
}

function useMoveForm({ projectId, contract, to, onClose }: ContractMoveSheetProps) {
  const move = useMoveContract(projectId, contract);
  const change = useSheetChange(onClose);
  const sheet = useSheetDraft(to !== null, contract.id, newDraft);
  const shown = useLast(to) ?? "sent";
  const submit = (): void => {
    if (!to || move.isPending) return;
    const errors = checkMove(to, sheet.draft);
    sheet.setShowErrors(hasErrors(errors));
    if (hasErrors(errors)) return;
    const { done } = contractMoveWords(to, contract);
    change(move, moveBody(to, sheet.draft), () => ({ title: done, tone: "success" }));
  };
  const errors = sheet.showErrors ? checkMove(shown, sheet.draft) : null;
  return { ...sheet, shown, errors, isPending: move.isPending, submit };
}

type MoveForm = ReturnType<typeof useMoveForm>;

/** What a move asks for besides a yes: the day for signing, a reason for ending. */
function MoveFields({ form: { shown, draft, patch, errors } }: { readonly form: MoveForm }) {
  if (shown === "signed") {
    return (
      <DateInput
        label="Signed on"
        required
        value={draft.day}
        onChange={(day) => patch({ day })}
        latest={indiaDay(new Date())}
        helpText="The day the last of the two sides signed"
        errorText={errors?.day}
        testID="contract-signed-on"
      />
    );
  }
  if (shown !== "terminated") return null;
  return (
    <Input
      label="Why it ends"
      required
      value={draft.reason}
      onChangeText={(reason) => patch({ reason })}
      multiline
      maxLength={REASON_MAX}
      helpText="Only the team sees it"
      errorText={errors?.reason}
      testID="contract-end-reason"
    />
  );
}

/**
 * Asks before a contract is moved on (D-324): what that does to the budget and to the hotel's enquiry, the day
 * it was signed, or why it ends.
 *
 *   <ContractMoveSheet projectId={wedding.id} contract={contract} to="signed" onClose={close} />
 */
export function ContractMoveSheet(props: ContractMoveSheetProps) {
  const form = useMoveForm(props);
  const words = contractMoveWords(form.shown, props.contract);
  return (
    <ConfirmSheet
      open={props.to !== null}
      onClose={props.onClose}
      title={words.title}
      description={words.description}
      confirmLabel={words.confirm}
      cancelLabel="Not now"
      destructive={form.shown === "terminated"}
      loading={form.isPending}
      onConfirm={form.submit}
      testID="contract-move"
    >
      <MoveFields form={form} />
    </ConfirmSheet>
  );
}
