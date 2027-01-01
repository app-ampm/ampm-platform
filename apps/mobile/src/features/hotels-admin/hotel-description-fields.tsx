import { Input } from "@ampm/ui";

import { LONG_TEXT_MAX } from "./hotel-form-fields";
import { HotelFormSection } from "./hotel-form-section";
import { checkedField, type ProfileFieldsProps } from "./hotel-profile.bindings";

/**
 * The hotel form's words for its page: the description clients read and its facilities, one per line as
 * the import's list rule reads them. Only the server checks them; what it refuses shows under the field.
 *
 *   <HotelDescriptionFields {...form.fields} />
 */
export function HotelDescriptionFields(props: ProfileFieldsProps) {
  return (
    <HotelFormSection title="What clients read" testID="hotel-words">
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
    </HotelFormSection>
  );
}
