import { useState } from "react";

import type { HotelMergeEditValue, HotelMergeItem } from "@ampm/core";
import { ConfirmSheet, Input } from "@ampm/ui";

import { MERGE_REVIEW_COPY } from "./merge-review-copy";
import {
  mergeEditKind,
  mergeEditStart,
  mergeEditValue,
  mergeItemTitle,
} from "./merge-review.model";
import { useResetOnOpen } from "./use-reset-on-open";

const COPY = MERGE_REVIEW_COPY.edit;

export interface MergeEditSheetProps {
  /** The item being edited; the sheet is closed while it is null. */
  readonly item: HotelMergeItem | null;
  readonly saving: boolean;
  readonly onClose: () => void;
  readonly onSave: (item: HotelMergeItem, value: HotelMergeEditValue) => void;
}

/** The typed text and its error, reset from the item each time the sheet opens. */
function useEditText(item: HotelMergeItem | null) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  useResetOnOpen(item !== null, () => {
    setText(item ? mergeEditStart(item) : "");
    setError(undefined);
  });
  const change = (next: string): void => {
    setText(next);
    setError(undefined);
  };
  return { text, change, error, setError };
}

/**
 * Edit one value of the merge review (plan §4.6): the reviewer types what Apply should write, starting
 * from the hotel's value; a list takes one item per line and a number must be one. The server checks the
 * value fits the field and answers the plan again.
 *
 *   <MergeEditSheet item={editing} saving={saving} onClose={stopEditing} onSave={saveEdit} />
 */
export function MergeEditSheet({ item, saving, onClose, onSave }: MergeEditSheetProps) {
  const state = useEditText(item);
  const kind = item ? mergeEditKind(item) : "text";
  const confirm = (): void => {
    if (item === null || saving) return;
    const value = mergeEditValue(kind, state.text);
    if (value === null) return state.setError(COPY.invalid);
    onSave(item, value);
  };
  const helpText =
    kind === "list" ? COPY.listHelp : kind === "number" ? COPY.numberHelp : undefined;
  return (
    <ConfirmSheet
      open={item !== null}
      onClose={onClose}
      title={COPY.title(item ? mergeItemTitle(item) : "")}
      description={item ? mergeItemTitle(item) : ""}
      confirmLabel={COPY.save}
      loading={saving}
      onConfirm={confirm}
      testID="merge-edit"
    >
      <Input
        label={COPY.valueLabel}
        value={state.text}
        onChangeText={state.change}
        helpText={helpText}
        errorText={state.error}
        multiline={kind !== "number"}
        keyboardType={kind === "number" ? "decimal-pad" : "default"}
        testID="merge-edit-value"
      />
    </ConfirmSheet>
  );
}
