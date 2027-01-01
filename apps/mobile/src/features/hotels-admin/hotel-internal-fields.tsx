import { Input, InternalPanel, Stack } from "@ampm/ui";

import { LONG_TEXT_MAX } from "./hotel-form-fields";
import { checkedField, type ProfileFieldsProps } from "./hotel-profile.bindings";

/**
 * AMPM's own rating and notes on the hotel (RESTRICTED-NOTES) inside the shared InternalPanel, whose frame
 * and heading keep them unmistakable from what clients read. Only for someone who may set them (D-171).
 *
 *   {form.notesEditable ? <HotelInternalFields {...form.fields} /> : null}
 */
export function HotelInternalFields(props: ProfileFieldsProps) {
  return (
    <InternalPanel label="Our rating and notes. Only the team sees this" testID="hotel-internal">
      <Stack gap={4.5} className="pt-1">
        <Input
          label="Our rating (1 to 5)"
          {...checkedField(props, "internalRating")}
          keyboardType="number-pad"
          testID="hotel-internal-rating"
        />
        <Input
          label="Our notes"
          {...checkedField(props, "internalNotes")}
          multiline
          maxLength={LONG_TEXT_MAX}
          testID="hotel-internal-notes"
        />
      </Stack>
    </InternalPanel>
  );
}
