import { useEffect, useState } from "react";

import { useAddRateItem, useUpdateRateItem } from "@ampm/api-client";
import { isAppError, type RateItemView } from "@ampm/core";
import { Button, Input, Sheet, Stack, Toggle, useToast } from "@ampm/ui";

import { hasErrors } from "./hotel-form-fields";
import {
  RATE_ITEM_TYPES,
  RATE_UNITS,
  rateItemTypeLabel,
  rateUnitLabel,
} from "./hotels-admin.format";
import { MediaOptionPicker } from "./media-option-picker";
import {
  buildRateItemBody,
  draftFromRateItem,
  rateAmountCopy,
  validateRateItem,
  type RateItemDraft,
  type RateItemErrors,
} from "./rate-cards.form";

const NO_ERRORS: RateItemErrors = {
  amount: undefined,
  amountMax: undefined,
  minQuantity: undefined,
};

type Patch = (next: Partial<RateItemDraft>) => void;

/** The rate-item create/edit form's state, validation and submission. */
function useRateItemForm(
  hotelId: string,
  cardId: string,
  open: boolean,
  item: RateItemView | null,
  onClose: () => void,
) {
  const toast = useToast();
  const create = useAddRateItem(hotelId);
  const update = useUpdateRateItem(hotelId);
  const [draft, setDraft] = useState<RateItemDraft>(() => draftFromRateItem(item));
  const [showErrors, setShowErrors] = useState(false);
  useEffect(() => {
    if (open) {
      setDraft(draftFromRateItem(item));
      setShowErrors(false);
    }
  }, [open, item]);
  const pending = create.isPending || update.isPending;
  const onError = (error: unknown): void =>
    void toast.show({
      title: isAppError(error) ? error.message : "Could not save the line",
      tone: "danger",
    });
  const onSuccess = (): void => {
    toast.show({ title: item ? "Line updated" : "Line added", tone: "success" });
    onClose();
  };
  const patch: Patch = (next) => setDraft((prev) => ({ ...prev, ...next }));
  const submit = (): void => {
    if (pending) return;
    if (hasErrors(validateRateItem(draft))) return setShowErrors(true);
    const body = buildRateItemBody(draft);
    if (!body) return setShowErrors(true);
    if (item) update.mutate({ cardId, itemId: item.id, body }, { onSuccess, onError });
    else create.mutate({ cardId, body }, { onSuccess, onError });
  };
  return {
    draft,
    patch,
    errors: showErrors ? validateRateItem(draft) : NO_ERRORS,
    pending,
    submit,
  };
}

interface AmountFieldsProps {
  readonly draft: RateItemDraft;
  readonly patch: Patch;
  readonly errors: RateItemErrors;
}

/**
 * The amount and its optional upper bound: rupees, or the percentage while the unit is percent, which
 * the labels and the help say.
 */
function AmountInputs({ draft, patch, errors }: AmountFieldsProps) {
  const copy = rateAmountCopy(draft.unit);
  return (
    <>
      <Input
        label={`Amount (${copy.symbol})`}
        required
        value={draft.amount}
        onChangeText={(amount) => patch({ amount })}
        keyboardType="decimal-pad"
        helpText={copy.help}
        errorText={errors.amount}
        testID="rate-item-amount"
      />
      <Input
        label={`Upper amount (${copy.symbol})`}
        value={draft.amountMax}
        onChangeText={(amountMax) => patch({ amountMax })}
        keyboardType="decimal-pad"
        helpText="For an indicative range (optional)"
        errorText={errors.amountMax}
        testID="rate-item-amount-max"
      />
    </>
  );
}

/** The amount, optional upper bound, unit and minimum quantity of a rate item. */
function AmountFields({ draft, patch, errors }: AmountFieldsProps) {
  return (
    <>
      <AmountInputs draft={draft} patch={patch} errors={errors} />
      <MediaOptionPicker
        label="Charged"
        value={draft.unit}
        options={RATE_UNITS}
        optionLabel={rateUnitLabel}
        onChange={(unit) => patch({ unit })}
        testID="rate-item-unit"
      />
      <Input
        label="At least how many"
        value={draft.minQuantity}
        onChangeText={(minQuantity) => patch({ minQuantity })}
        keyboardType="number-pad"
        errorText={errors.minQuantity}
        testID="rate-item-min-quantity"
      />
    </>
  );
}

export interface RateItemEditSheetProps {
  readonly hotelId: string;
  readonly cardId: string;
  readonly open: boolean;
  /** The rate item being edited, or null to add a new one. */
  readonly item: RateItemView | null;
  readonly onClose: () => void;
}

/** Add or edit a rate item (type, amount or range, unit, inclusions, whether clients see it). HT/SA only. */
export function RateItemEditSheet({
  hotelId,
  cardId,
  open,
  item,
  onClose,
}: RateItemEditSheetProps) {
  const { draft, patch, errors, pending, submit } = useRateItemForm(
    hotelId,
    cardId,
    open,
    item,
    onClose,
  );
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={item ? "Edit the line" : "Add a line"}
      size="full"
      testID="rate-item-edit"
      footer={
        <Button fullWidth loading={pending} onPress={submit} testID="rate-item-edit-submit">
          {item ? "Save" : "Add line"}
        </Button>
      }
    >
      <Stack gap={4}>
        <MediaOptionPicker
          label="What is it for?"
          value={draft.itemType}
          options={RATE_ITEM_TYPES}
          optionLabel={rateItemTypeLabel}
          onChange={(itemType) => patch({ itemType })}
          testID="rate-item-type"
        />
        <AmountFields draft={draft} patch={patch} errors={errors} />
        <Toggle
          label="A guide price"
          description="Not a firm quote: clients read it as indicative"
          value={draft.isIndicative}
          onValueChange={(isIndicative) => patch({ isIndicative })}
          testID="rate-item-indicative"
        />
        <Input
          label="What it includes"
          value={draft.inclusionsText}
          onChangeText={(inclusionsText) => patch({ inclusionsText })}
          multiline
          helpText="Optional, for example breakfast and taxes"
          testID="rate-item-inclusions"
        />
        <Toggle
          label="Clients can see it"
          description="Off, the line stays with the team"
          value={draft.clientVisible}
          onValueChange={(clientVisible) => patch({ clientVisible })}
          testID="rate-item-client-visible"
        />
      </Stack>
    </Sheet>
  );
}
