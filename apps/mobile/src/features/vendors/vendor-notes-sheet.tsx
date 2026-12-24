import { useWriteVendorNotes } from "@ampm/api-client";
import type { VendorNotes } from "@ampm/core";
import { Button, Input, Select, Sheet, Stack } from "@ampm/ui";

import { LONG_TEXT_MAX, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { InternalHint } from "@/features/hotels-admin/internal-hint";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

export interface VendorNotesSheetProps {
  readonly vendorId: string;
  readonly notes: VendorNotes;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

const NOT_RATED = "none";
/** One to five, the best on top. */
const RATINGS = [
  { value: "5", label: "5, the best we work with" },
  { value: "4", label: "4, very good" },
  { value: "3", label: "3, good" },
  { value: "2", label: "2, needs watching" },
  { value: "1", label: "1, we’d rather not" },
  { value: NOT_RATED, label: "Not rated yet" },
] as const;
type Rating = (typeof RATINGS)[number]["value"];

const draftFrom = ({ internalRating, internalNotes }: VendorNotes) => ({
  rating: RATINGS.find(({ value }) => value === String(internalRating))?.value ?? NOT_RATED,
  notes: internalNotes ?? "",
});

const ratingOf = (rating: Rating): number | null => (rating === NOT_RATED ? null : Number(rating));

function useNotesForm({ vendorId, notes, isOpen, onClose }: VendorNotesSheetProps) {
  const write = useWriteVendorNotes(vendorId);
  const send = useSheetChange(onClose);
  const { draft, patch } = useSheetDraft(isOpen, notes, draftFrom);
  const submit = (): void => {
    if (write.isPending) return;
    const body = {
      internalRating: ratingOf(draft.rating),
      internalNotes: textOrNull(withoutNul(draft.notes)),
    };
    send(write, body, () => ({ title: "Saved", tone: "success" }));
  };
  return { draft, patch, submit, isPending: write.isPending };
}

/**
 * Rate a vendor from one to five and write what the team should know (TW-61). Neither ever reaches a client.
 *
 *   <VendorNotesSheet vendorId={id} notes={notes} isOpen={isEditing} onClose={close} />
 */
export function VendorNotesSheet(props: VendorNotesSheetProps) {
  const { draft, patch, submit, isPending } = useNotesForm(props);
  return (
    <Sheet
      open={props.isOpen}
      onClose={props.onClose}
      title="What we think of them"
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="vendor-notes-save">
          Save
        </Button>
      }
      testID="vendor-notes-sheet"
    >
      <Stack gap={4}>
        <InternalHint text="Clients never see this" />
        <Select
          label="Our rating"
          value={draft.rating}
          options={RATINGS}
          onChange={(rating) => patch({ rating })}
          testID="vendor-rating"
        />
        <Input
          label="Notes"
          value={draft.notes}
          onChangeText={(next) => patch({ notes: next })}
          multiline
          maxLength={LONG_TEXT_MAX}
          placeholder="e.g. Ask before December"
          testID="vendor-notes-text"
        />
      </Stack>
    </Sheet>
  );
}
