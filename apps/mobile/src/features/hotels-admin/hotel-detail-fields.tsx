import { Input } from "@ampm/ui";

import { LONG_TEXT_MAX } from "./hotel-form-fields";
import { checkedField, type ProfileFieldsProps } from "./hotel-profile.bindings";

/**
 * The hotel's details under its identity: its room count, its website, and the client-facing free text
 * it shows in discovery (its description and its amenities, one per line as the import's list rule
 * reads them). Only the server checks the website, description and amenities; what it refuses shows
 * under the field.
 *
 *   <HotelDetailFields draft={draft} patch={patch} errors={errors} fieldRef={fieldRef} />
 */
export function HotelDetailFields(props: ProfileFieldsProps) {
  return (
    <>
      <Input
        label="Total rooms"
        {...checkedField(props, "totalRooms")}
        keyboardType="number-pad"
        placeholder="e.g. 120"
        testID="hotel-rooms"
      />
      <Input
        label="Its own website"
        {...checkedField(props, "website")}
        keyboardType="url"
        autoCapitalize="none"
        placeholder="https://…"
        testID="hotel-website"
      />
      <Input
        label="About the hotel"
        helpText="Clients read this on the hotel’s page."
        {...checkedField(props, "descriptionClient")}
        multiline
        maxLength={LONG_TEXT_MAX}
        testID="hotel-description"
      />
      <Input
        label="Facilities"
        helpText="One per line. A | also separates two."
        {...checkedField(props, "facilities")}
        multiline
        testID="hotel-facilities"
      />
    </>
  );
}
