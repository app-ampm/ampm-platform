import { useMoveFunction, type FunctionMove } from "@ampm/api-client";
import { TAKE_BACK_REASON_MAX, type FunctionChecks } from "@ampm/core";
import { ConfirmSheet, Input } from "@ampm/ui";

import { reasonError } from "@/features/accounts/accounts.form";
import { withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { functionMoveWords, type FunctionVerb } from "./function-moves";

/** A move that is asked about, of a function as it stood when it was pressed. */
export interface FunctionMoveAsk {
  readonly verb: FunctionVerb;
  readonly entry: FunctionChecks;
}

export interface FunctionMoveSheetProps {
  readonly projectId: string;
  /** Null while the sheet is closed. */
  readonly ask: FunctionMoveAsk | null;
  readonly onClose: () => void;
}

const EMPTY = () => ({ reason: "" });

function bodyOf({ verb, entry }: FunctionMoveAsk, reason: string): FunctionMove {
  const functionId = entry.function.id;
  if (verb !== "take-back") return { functionId, verb };
  return { functionId, verb, from: entry.readiness === "completed" ? "completed" : "live", reason };
}

function useFunctionMove({ projectId, ask, onClose }: FunctionMoveSheetProps) {
  const isOpen = ask !== null;
  const asked = useAtOpening(isOpen, ask);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, asked, EMPTY);
  const move = useMoveFunction(projectId);
  const change = useSheetChange(onClose);
  const reason = withoutNul(draft.reason).trim();
  const isBack = asked?.verb === "take-back";
  const error = isBack ? reasonError(reason) : undefined;
  const submit = (): void => {
    if (!asked || move.isPending) return;
    setShowErrors(error !== undefined);
    if (error) return;
    const { done } = functionMoveWords(asked.verb, asked.entry);
    change(move, bodyOf(asked, reason), () => ({ title: done, tone: "success" }));
  };
  const words = asked ? functionMoveWords(asked.verb, asked.entry) : null;
  const errorText = showErrors ? error : undefined;
  return { words, isBack, draft, patch, errorText, submit, isPending: move.isPending };
}

/**
 * Asks before a function goes live, is over, or is taken back, which needs a reason (AC-13.1, D-419). What still keeps
 * it from going live is said in the server's own words, and the sheet stays open.
 *
 *   <FunctionMoveSheet projectId={projectId} ask={{ verb: "go-live", entry }} onClose={close} />
 */
export function FunctionMoveSheet(props: FunctionMoveSheetProps) {
  const { words, isBack, draft, patch, errorText, submit, isPending } = useFunctionMove(props);
  return (
    <ConfirmSheet
      open={props.ask !== null}
      onClose={props.onClose}
      title={words?.title ?? ""}
      description={words?.description ?? ""}
      confirmLabel={words?.confirm ?? ""}
      loading={isPending}
      onConfirm={submit}
      testID="function-move"
    >
      {isBack ? (
        <Input
          label="Reason"
          required
          multiline
          value={draft.reason}
          onChangeText={(reason) => patch({ reason })}
          errorText={errorText}
          maxLength={TAKE_BACK_REASON_MAX}
          testID="function-move-reason"
        />
      ) : null}
    </ConfirmSheet>
  );
}
