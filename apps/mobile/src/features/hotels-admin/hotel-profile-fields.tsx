import type { HotelStaffListItem } from "@ampm/core";

import { PageColumns } from "@/components/page-columns";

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
 * The hotel form's parts (AHotelEdit), straight on the page as the hotel's own page has them: what it is and what
 * clients read, where it is and how guests get there, what it offers; beside them who sees it and, behind the lock,
 * AMPM's own terms and notes. On a phone and a tablet they follow one another in the same order, which
 * `PROFILE_FIELD_ORDER` keeps.
 *
 *   <HotelProfileFields form={form} hotel={hotel} onAddDestination={addDestination} />
 */
export function HotelProfileFields({ form, hotel, onAddDestination }: HotelProfileFieldsProps) {
  const { fields, notesEditable } = form;
  return (
    <PageColumns
      look="close"
      main={
        <>
          <HotelIdentityFields {...fields} onAddDestination={onAddDestination} />
          <HotelDescriptionFields {...fields} />
          <HotelLocationFields {...fields} />
          <HotelAccessFields {...fields} />
          <HotelEventSpaceFields {...fields} />
          <HotelFoodFields {...fields} savedCuisines={hotel?.cuisines ?? []} />
        </>
      }
      side={
        <>
          <HotelVisibilityFields draft={fields.draft} patch={fields.patch} hotel={hotel} />
          <HotelBookingTermsFields {...fields} />
          {notesEditable ? <HotelInternalFields {...fields} /> : null}
        </>
      }
      testID="hotel-form"
    />
  );
}
