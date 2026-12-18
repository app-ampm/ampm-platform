import { useEffect, useState } from "react";

import { useDuplicateRateCard } from "@ampm/api-client";
import { isAppError, type RateCardView } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text, useToast } from "@ampm/ui";

import { hasErrors } from "./hotel-form-fields";
import type { RateCardErrors } from "./rate-cards.form";
import {
  buildDuplicateBody,
  duplicateDraft,
  duplicatedToast,
  validateSeason,
  type SeasonDraft,
} from "./rate-card-season.form";

const EMPTY: SeasonDraft = { name: "", validFrom: "", validTo: "" };

export interface RateCardDuplicateSheetProps {
  readonly hotelId: string;
  /** The card to copy while the sheet is open; null closes it. */
  readonly card: RateCardView | null;
  readonly onClose: () => void;
}

/** The sheet's draft, a year on from the card each time it opens, and the duplicate itself. */
function useDuplicateForm({ hotelId, card, onClose }: RateCardDuplicateSheetProps) {
  const toast = useToast();
  const duplicate = useDuplicateRateCard(hotelId);
  const [draft, setDraft] = useState<SeasonDraft>(EMPTY);
  const [showErrors, setShowErrors] = useState(false);
  useEffect(() => {
    if (card) {
      setDraft(duplicateDraft(card));
      setShowErrors(false);
    }
  }, [card]);
  const submit = (): void => {
    if (!card || duplicate.isPending) return;
    if (hasErrors(validateSeason(draft))) return setShowErrors(true);
    duplicate.mutate(
      { cardId: card.id, body: buildDuplicateBody(draft) },
      {
        onSuccess: (result) => {
          toast.show({
            ...duplicatedToast(result.card.name, result.skippedItems),
            tone: "success",
          });
          onClose();
        },
        onError: (error) =>
          toast.show({
            title: isAppError(error) ? error.message : "Could not duplicate the rate card",
            tone: "danger",
          }),
      },
    );
  };
  const patch = (next: Partial<SeasonDraft>): void => setDraft((prev) => ({ ...prev, ...next }));
  const errors = showErrors ? validateSeason(draft) : null;
  return { draft, patch, errors, submit, pending: duplicate.isPending };
}

interface SeasonFieldsProps {
  readonly card: RateCardView | null;
  readonly draft: SeasonDraft;
  readonly patch: (next: Partial<SeasonDraft>) => void;
  readonly errors: RateCardErrors | null;
}

/** What the copy is, then its name and season, filled a year on. */
function SeasonFields({ card, draft, patch, errors }: SeasonFieldsProps) {
  return (
    <Stack gap={4}>
      <Text tone="muted">
        {`Copies ${card?.name ?? "the card"} and its items into a new draft. Verify the draft before clients see it.`}
      </Text>
      <Input
        label="Name"
        required
        value={draft.name}
        onChangeText={(name) => patch({ name })}
        errorText={errors?.name}
        testID="rate-card-duplicate-name"
      />
      <Input
        label="Valid from"
        value={draft.validFrom}
        onChangeText={(validFrom) => patch({ validFrom })}
        helpText="YYYY-MM-DD (optional)"
        errorText={errors?.validFrom}
        testID="rate-card-duplicate-from"
      />
      <Input
        label="Valid to"
        value={draft.validTo}
        onChangeText={(validTo) => patch({ validTo })}
        helpText="YYYY-MM-DD (optional)"
        errorText={errors?.validTo}
        testID="rate-card-duplicate-to"
      />
    </Stack>
  );
}

/**
 * "Duplicate for next season" (TW-23, D-236): a new draft card with the source's items, named and dated a
 * year on, both editable. The source keeps its status; the copy needs verifying before clients see it.
 */
export function RateCardDuplicateSheet(props: RateCardDuplicateSheetProps) {
  const { draft, patch, errors, submit, pending } = useDuplicateForm(props);
  return (
    <Sheet
      open={props.card !== null}
      onClose={props.onClose}
      title="Duplicate for next season"
      testID="rate-card-duplicate"
      footer={
        <Button fullWidth loading={pending} onPress={submit} testID="rate-card-duplicate-submit">
          Create draft
        </Button>
      }
    >
      <SeasonFields card={props.card} draft={draft} patch={patch} errors={errors} />
    </Sheet>
  );
}
