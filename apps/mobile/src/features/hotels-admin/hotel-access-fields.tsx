import { Input } from "@ampm/ui";

import { FieldPair } from "./field-pair";
import { LONG_TEXT_MAX } from "./hotel-form-fields";
import { HotelFormSection } from "./hotel-form-section";
import type { ProfileFieldKey } from "./hotel-profile.errors";
import {
  checkedField,
  textField,
  type ProfileFieldsProps,
  type ProfileTextKey,
} from "./hotel-profile.bindings";

/** The longest name of an airport or a station the contract takes. */
const PLACE_NAME_MAX = 255;

interface TravelLegProps extends ProfileFieldsProps {
  /** The place reached, as each label starts: "Airport", "Railway station", "City centre". */
  readonly place: string;
  readonly testID: string;
  /** The field naming the place, with its label; a city centre has none. */
  readonly name?: { readonly key: ProfileTextKey; readonly label: string } | undefined;
  readonly kmKey: ProfileTextKey & ProfileFieldKey;
  readonly minutesKey: ProfileTextKey & ProfileFieldKey;
}

/** How a guest reaches one place: its name, then the distance in km beside the drive in minutes. */
function TravelLeg({ place, testID, name, kmKey, minutesKey, ...props }: TravelLegProps) {
  return (
    <>
      {name ? (
        <Input
          label={name.label}
          {...textField(props, name.key)}
          maxLength={PLACE_NAME_MAX}
          testID={`${testID}-name`}
        />
      ) : null}
      <FieldPair>
        <Input
          label={`${place} distance (km)`}
          {...checkedField(props, kmKey)}
          keyboardType="decimal-pad"
          testID={`${testID}-km`}
        />
        <Input
          label={`${place} drive (minutes)`}
          {...checkedField(props, minutesKey)}
          keyboardType="number-pad"
          testID={`${testID}-minutes`}
        />
      </FieldPair>
    </>
  );
}

/**
 * How guests reach the hotel (D-178): the nearest airport and railway station and the city centre, each
 * with its distance and its drive, then notes on the last stretch.
 *
 *   <HotelAccessFields {...form.fields} />
 */
export function HotelAccessFields(props: ProfileFieldsProps) {
  return (
    <HotelFormSection title="Getting there" testID="hotel-access">
      <TravelLeg
        {...props}
        place="Airport"
        testID="hotel-airport"
        name={{ key: "airportName", label: "Nearest airport" }}
        kmKey="airportDistanceKm"
        minutesKey="airportDriveMinutes"
      />
      <TravelLeg
        {...props}
        place="Railway station"
        testID="hotel-railway"
        name={{ key: "railwayStationName", label: "Nearest railway station" }}
        kmKey="railwayDistanceKm"
        minutesKey="railwayDriveMinutes"
      />
      <TravelLeg
        {...props}
        place="City centre"
        testID="hotel-city-centre"
        kmKey="cityCentreDistanceKm"
        minutesKey="cityCentreDriveMinutes"
      />
      <Input
        label="The last stretch"
        helpText="Roads, ferries, last-mile transfers, parking for coaches."
        {...textField(props, "accessNotes")}
        multiline
        maxLength={LONG_TEXT_MAX}
        testID="hotel-access-notes"
      />
    </HotelFormSection>
  );
}
