import { Input } from "@ampm/ui";

import { FieldPair } from "./field-pair";
import { DestinationField } from "./hotel-destination-field";
import { HotelFormSection } from "./hotel-form-section";
import { checkedField, textField, type ProfileFieldsProps } from "./hotel-profile.bindings";

/** The longest name, brand, group or category the contract takes. */
const SHORT_TEXT_MAX = 255;

/** Its stars and its rooms. */
function SizeFields(props: ProfileFieldsProps) {
  return (
    <FieldPair>
      <Input
        label="Stars"
        {...textField(props, "starCategory")}
        maxLength={SHORT_TEXT_MAX}
        placeholder="e.g. 5"
        testID="hotel-star"
      />
      <Input
        label="Total rooms"
        {...checkedField(props, "totalRooms")}
        keyboardType="number-pad"
        placeholder="e.g. 120"
        testID="hotel-rooms"
      />
    </FieldPair>
  );
}

/** The brand it trades under and the group behind it. */
function BrandFields(props: ProfileFieldsProps) {
  return (
    <FieldPair>
      <Input
        label="Brand"
        {...textField(props, "brand")}
        maxLength={SHORT_TEXT_MAX}
        placeholder="e.g. Example Collection"
        testID="hotel-brand"
      />
      <Input
        label="Parent group"
        helpText="The company or group behind the brand, if any."
        {...textField(props, "parentGroup")}
        maxLength={SHORT_TEXT_MAX}
        testID="hotel-parent-group"
      />
    </FieldPair>
  );
}

export interface HotelIdentityFieldsProps extends ProfileFieldsProps {
  /** The way to Destinations while there is no place to file a hotel under; none for a role that may not add one. */
  readonly onAddDestination: (() => void) | undefined;
}

/**
 * The hotel form's first part: its name and its place, the only two a new hotel needs, then its stars
 * and rooms, its brand and group, its own website, and the other names it goes by (INTERNAL: duplicate
 * hints and imports match on them; never shown to clients).
 *
 *   <HotelIdentityFields {...form.fields} onAddDestination={addDestination} />
 */
export function HotelIdentityFields({ onAddDestination, ...props }: HotelIdentityFieldsProps) {
  const { draft, patch, errors } = props;
  return (
    <HotelFormSection title="The hotel" testID="hotel-identity">
      <Input
        label="Hotel name"
        required
        {...checkedField(props, "name")}
        autoCapitalize="words"
        maxLength={SHORT_TEXT_MAX}
        testID="hotel-name"
      />
      <DestinationField
        value={draft.destinationId}
        onChange={(destinationId) => patch({ destinationId })}
        error={errors.destinationId}
        onAddDestination={onAddDestination}
      />
      <SizeFields {...props} />
      <BrandFields {...props} />
      <Input
        label="Its own website"
        {...checkedField(props, "website")}
        keyboardType="url"
        autoCapitalize="none"
        placeholder="https://…"
        testID="hotel-website"
      />
      <Input
        label="Other names"
        helpText="One per line (a | also separates two), up to 20. Clients never see these."
        {...checkedField(props, "nameAliases")}
        multiline
        testID="hotel-name-variants"
      />
    </HotelFormSection>
  );
}
