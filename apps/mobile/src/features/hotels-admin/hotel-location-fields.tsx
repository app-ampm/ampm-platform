import { Input } from "@ampm/ui";

import { FieldPair } from "./field-pair";
import { LONG_TEXT_MAX } from "./hotel-form-fields";
import { HotelFormSection } from "./hotel-form-section";
import { checkedField, textField, type ProfileFieldsProps } from "./hotel-profile.bindings";

/** The longest name or place the contract takes. */
const SHORT_TEXT_MAX = 255;
/** The longest postal code and Maps link the contract takes. */
const POSTAL_CODE_MAX = 16;
const MAPS_URL_MAX = 2048;

/** The street address, then the locality, city and state it sits in and its postal code. */
function AddressFields(props: ProfileFieldsProps) {
  return (
    <>
      <Input
        label="Address"
        {...textField(props, "address")}
        multiline
        maxLength={LONG_TEXT_MAX}
        testID="hotel-address"
      />
      <FieldPair>
        <Input
          label="Locality"
          helpText="The neighbourhood or area, e.g. the lakeside or the old city."
          {...textField(props, "locality")}
          maxLength={SHORT_TEXT_MAX}
          testID="hotel-locality"
        />
        <Input
          label="City"
          {...textField(props, "city")}
          maxLength={SHORT_TEXT_MAX}
          testID="hotel-city"
        />
      </FieldPair>
      <FieldPair>
        <Input
          label="State"
          {...textField(props, "state")}
          maxLength={SHORT_TEXT_MAX}
          testID="hotel-state"
        />
        <Input
          label="PIN code"
          {...checkedField(props, "postalCode")}
          autoCapitalize="characters"
          maxLength={POSTAL_CODE_MAX}
          testID="hotel-postal-code"
        />
      </FieldPair>
    </>
  );
}

/** The hotel's Google Maps and Street View links (D-248). */
function MapLinkFields(props: ProfileFieldsProps) {
  return (
    <>
      <Input
        label="Google Maps link"
        helpText="An https link from google.com/maps or maps.app.goo.gl."
        {...checkedField(props, "mapsUrl")}
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={MAPS_URL_MAX}
        testID="hotel-maps-url"
      />
      <Input
        label="Street View link"
        helpText="Clients and demo visitors open it. In Google Maps, open Street View at the hotel and copy its link."
        {...checkedField(props, "streetViewRef")}
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={MAPS_URL_MAX}
        testID="hotel-street-view"
      />
    </>
  );
}

/** The point on the map. */
function CoordinateFields(props: ProfileFieldsProps) {
  return (
    <FieldPair>
      <Input
        label="Latitude"
        {...checkedField(props, "latitude")}
        keyboardType="numbers-and-punctuation"
        placeholder="e.g. 24.576100"
        testID="hotel-latitude"
      />
      <Input
        label="Longitude"
        {...checkedField(props, "longitude")}
        keyboardType="numbers-and-punctuation"
        placeholder="e.g. 73.683300"
        testID="hotel-longitude"
      />
    </FieldPair>
  );
}

/**
 * Where the hotel is (D-178): its address, its map and Street View links, and its coordinates. An Indian
 * PIN code is checked against the country of the place it is filed under.
 *
 *   <HotelLocationFields {...form.fields} />
 */
export function HotelLocationFields(props: ProfileFieldsProps) {
  return (
    <HotelFormSection title="Where it is" testID="hotel-location">
      <AddressFields {...props} />
      <MapLinkFields {...props} />
      <CoordinateFields {...props} />
    </HotelFormSection>
  );
}
