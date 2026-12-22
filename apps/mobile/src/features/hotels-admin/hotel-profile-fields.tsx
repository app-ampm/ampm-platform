import type { HotelStaffListItem } from "@ampm/core";
import { Columns, Stack } from "@ampm/ui";

import { HotelAccessFields } from "./hotel-access-fields";
import { HotelBookingTermsFields } from "./hotel-booking-terms-fields";
import { HotelDescriptionFields } from "./hotel-description-fields";
import { HotelEventSpaceFields } from "./hotel-event-space-fields";
import { HotelFoodFields } from "./hotel-food-fields";
import { HotelIdentityFields } from "./hotel-identity-fields";
import { HotelInternalFields } from "./hotel-internal-fields";
import { HotelLocationFields } from "./hotel-location-fields";
import { HotelVisibilityFields } from "./hotel-visibility-fields";
import type { HotelProfileForm } from "./use-hotel-profile-form";

export interface HotelProfileFieldsProps {
  readonly form: HotelProfileForm;
  /** The hotel as it is saved; null for a new one. */
  readonly hotel: HotelStaffListItem | null;
  readonly onAddDestination: (() => void) | undefined;
}

/**
 * The hotel form's cards, laid out as the hotel's own page is: what it is and where at the left, who sees
 * it, what it offers and AMPM's own terms and notes at the right. On a phone and a tablet they follow one
 * another in the same order, which `PROFILE_FIELD_ORDER` keeps.
 *
 *   <HotelProfileFields form={form} hotel={hotel} onAddDestination={addDestination} />
 */
export function HotelProfileFields({ form, hotel, onAddDestination }: HotelProfileFieldsProps) {
  const { fields, notesEditable } = form;
  return (
    <Columns ratios={[2, 1]} gap={4.5} align="start" testID="hotel-form">
      <Stack key="hotel" gap={4.5}>
        <HotelIdentityFields {...fields} onAddDestination={onAddDestination} />
        <HotelDescriptionFields {...fields} />
        <HotelLocationFields {...fields} />
        <HotelAccessFields {...fields} />
      </Stack>
      <Stack key="handling" gap={4.5}>
        <HotelVisibilityFields draft={fields.draft} patch={fields.patch} hotel={hotel} />
        <HotelEventSpaceFields {...fields} />
        <HotelFoodFields {...fields} savedCuisines={hotel?.cuisines ?? []} />
        <HotelBookingTermsFields {...fields} />
        {notesEditable ? <HotelInternalFields {...fields} /> : null}
      </Stack>
    </Columns>
  );
}
