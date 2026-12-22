import type { WeddingHotelRole } from "@ampm/core";
import { Input, Select, Stack, Text } from "@ampm/ui";

import { HOTEL_ROLE_OPTIONS } from "./wedding-places.format";

/** The longest note the contract takes. */
export const PLACE_NOTES_MAX = 10_000;

export interface PlaceNotesFieldProps {
  readonly value: string;
  readonly onChange: (notes: string) => void;
}

/** The team's own words about a hotel or a venue, which the family is never sent. */
export function PlaceNotesField({ value, onChange }: PlaceNotesFieldProps) {
  return (
    <Input
      label="Notes"
      value={value}
      onChangeText={onChange}
      helpText="Only the team sees this"
      multiline
      maxLength={PLACE_NOTES_MAX}
      testID="place-notes"
    />
  );
}

export interface HotelRoleFieldProps {
  readonly role: WeddingHotelRole;
  readonly onChange: (role: WeddingHotelRole) => void;
  /** What the choice does to the wedding's main hotel. */
  readonly note: string | undefined;
}

/**
 * What a hotel is to the wedding, with what the choice brings along said under it.
 *
 *   <HotelRoleField role={role} onChange={setRole} note={roleNote(role, hotels)} />
 */
export function HotelRoleField({ role, onChange, note }: HotelRoleFieldProps) {
  return (
    <Stack gap={2}>
      <Select
        label="What it is for"
        value={role}
        options={HOTEL_ROLE_OPTIONS}
        onChange={onChange}
        testID="hotel-role"
      />
      {note ? (
        <Text accessibilityLiveRegion="polite" testID="hotel-role-note">
          {note}
        </Text>
      ) : null}
    </Stack>
  );
}
