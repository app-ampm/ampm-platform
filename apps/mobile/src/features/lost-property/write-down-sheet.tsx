import { useAddLostItem, useChangeLostItem } from "@ampm/api-client";
import {
  indiaDay,
  LOST_ITEM_PLACE_MAX,
  LOST_ITEM_WHAT_MAX,
  type DayFunction,
  type LostItem,
  type WeddingLostProperty,
} from "@ampm/core";
import { DateInput, Input, Select, Sheet, Stack } from "@ampm/ui";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { DayButton } from "@/features/wedding-day/day-button";
import { placeOptions } from "@/features/wedding-day/place-choice";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  bodyOf,
  draftFrom,
  editsOf,
  errorsOf,
  FIELD_ORDER,
  LABELS,
  type LostErrors,
} from "./lost-item-form";

export interface WriteDownSheetProps {
  readonly projectId: string;
  readonly functions: readonly DayFunction[];
  /** What is changed, `"new"` for something that was just found, null while the sheet is closed. */
  readonly target: LostItem | "new" | null;
  readonly onClose: () => void;
  /** Something new stands on the list: its photos can be added now. */
  readonly onAdded: (itemId: string) => void;
}

const NO_ERRORS: Partial<LostErrors> = {};
const DONE = { title: "It is written down", tone: "success" } as const;

/** Whichever was written down last stands at the end of the ids. */
const newestOf = ({ items }: WeddingLostProperty): string | undefined =>
  items
    .map(({ id }) => id)
    .sort()
    .at(-1);

function useWriteDown({ projectId, functions, target, onClose, onAdded }: WriteDownSheetProps) {
  const isOpen = target !== null;
  const item = target === "new" ? null : target;
  const source = useAtOpening(isOpen, isOpen ? { item, functions } : null);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, source, draftFrom);
  const add = useAddLostItem(projectId);
  const save = useChangeLostItem(projectId);
  // One that is new stands in its panel next, which closes this.
  const added = useSheetChange(() => undefined);
  const changed = useSheetChange(onClose);
  const checks = useBlockedSave(LABELS, FIELD_ORDER);
  const today = indiaDay(new Date());
  const errors = errorsOf(draft, today);
  const isPending = add.isPending || save.isPending;
  const submit = (): void => {
    if (!source || isPending) return;
    setShowErrors(hasErrors(errors));
    if (checks.blocked(errors)) return;
    if (source.item === null) {
      return added(add, bodyOf(draft), (all) => {
        onAdded(newestOf(all) ?? "");
        return DONE;
      });
    }
    const { id: itemId, version } = source.item;
    const edits = editsOf(draft, source.item);
    if (Object.keys(edits).length === 0) return onClose();
    changed(save, { itemId, change: { version, ...edits } }, () => DONE);
  };
  const { fieldRef } = checks;
  return {
    draft,
    patch,
    errors: showErrors ? errors : NO_ERRORS,
    fieldRef,
    isPending,
    submit,
    today,
  };
}

type FieldsProps = Omit<ReturnType<typeof useWriteDown>, "isPending" | "submit"> &
  Pick<WriteDownSheetProps, "functions">;

const Fields = (props: FieldsProps) => (
  <Stack gap={4}>
    <WhatFields {...props} />
    <WhenFields {...props} />
  </Stack>
);

/** What it is, and where it lay. */
const WhatFields = ({ draft, patch, errors, fieldRef }: FieldsProps) => (
  <>
    <Input
      label={LABELS.what}
      required
      placeholder="e.g. Gold earring with a pearl"
      value={draft.what}
      onChangeText={(what) => patch({ what })}
      errorText={errors.what}
      maxLength={LOST_ITEM_WHAT_MAX}
      ref={fieldRef("what")}
      testID="lost-what"
    />
    <Input
      label={LABELS.place}
      required
      placeholder="e.g. Under table 12"
      value={draft.place}
      onChangeText={(place) => patch({ place })}
      errorText={errors.place}
      maxLength={LOST_ITEM_PLACE_MAX}
      ref={fieldRef("place")}
      testID="lost-place"
    />
  </>
);

/** At which function and on which day, and where it is now. */
const WhenFields = ({ draft, patch, errors, fieldRef, today, functions }: FieldsProps) => (
  <>
    <Select
      label="At which function"
      value={draft.functionId}
      options={placeOptions(functions)}
      onChange={(functionId) => patch({ functionId })}
      testID="lost-function"
    />
    <DateInput
      label={LABELS.foundOn}
      required
      value={draft.foundOn}
      latest={today}
      onChange={(foundOn) => patch({ foundOn })}
      errorText={errors.foundOn}
      ref={fieldRef("foundOn")}
      testID="lost-found-on"
    />
    <Input
      label="Where it is kept"
      placeholder="e.g. Hospitality desk, box 2"
      value={draft.keptAt}
      onChangeText={(keptAt) => patch({ keptAt })}
      maxLength={LOST_ITEM_PLACE_MAX}
      testID="lost-kept-at"
    />
  </>
);

/**
 * Write down something that was found, or put right what one says (TW-45, D-425).
 *
 *   <WriteDownSheet {...{ projectId, functions }} target="new" onClose={close} onAdded={open} />
 */
export function WriteDownSheet(props: WriteDownSheetProps) {
  const { target, functions, onClose } = props;
  const { isPending, submit, ...form } = useWriteDown(props);
  return (
    <Sheet
      open={target !== null}
      onClose={onClose}
      title={target === "new" ? "Something was found" : "Change what it says"}
      footer={
        <DayButton fullWidth loading={isPending} onPress={submit} testID="lost-save">
          {target === "new" ? "Write it down" : "Save"}
        </DayButton>
      }
      testID="lost-write-sheet"
    >
      <Fields {...form} functions={functions} />
    </Sheet>
  );
}
