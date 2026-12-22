import type { HotelStaffListItem } from "@ampm/core";
import { Toggle } from "@ampm/ui";

import { HotelFormCard } from "./hotel-form-card";
import type { ProfileFieldsProps } from "./hotel-profile.bindings";
import { HotelWebsiteField } from "./hotel-website-field";
import { HOTEL_STATUSES, hotelStatusLabel } from "./hotels-admin.format";
import { MediaOptionPicker } from "./media-option-picker";

export interface HotelVisibilityFieldsProps extends Pick<ProfileFieldsProps, "draft" | "patch"> {
  /** The hotel as it is saved, for the website switch's lock; null for a new one. */
  readonly hotel: HotelStaffListItem | null;
}

/**
 * Who sees the hotel: its status in the catalogue, demo visitors, and the public website once its photos
 * are cleared.
 *
 *   <HotelVisibilityFields {...form.fields} hotel={hotel} />
 */
export function HotelVisibilityFields({ draft, patch, hotel }: HotelVisibilityFieldsProps) {
  return (
    <HotelFormCard title="Who sees it" testID="hotel-visibility">
      <MediaOptionPicker
        label="Status"
        value={draft.status}
        options={HOTEL_STATUSES}
        optionLabel={hotelStatusLabel}
        onChange={(status) => patch({ status })}
        testID="hotel-status"
      />
      <Toggle
        label="Show it in demos"
        value={draft.demoVisible}
        onValueChange={(demoVisible) => patch({ demoVisible })}
        testID="hotel-demo"
      />
      <HotelWebsiteField
        value={draft.publicShowcase}
        onChange={(publicShowcase) => patch({ publicShowcase })}
        hotel={hotel}
      />
    </HotelFormCard>
  );
}
