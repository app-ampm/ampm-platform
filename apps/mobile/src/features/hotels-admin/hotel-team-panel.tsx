import type { HotelStaffDetail } from "@ampm/core";
import { Divider, InternalPanel, Stack, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";

import { HotelContacts } from "./hotel-contacts";
import { bookingTermFacts } from "./hotel-facts.format";

/** AMPM's own rating and notes (RESTRICTED-NOTES), which the response carries only for a reader of them. */
function notesFacts(hotel: HotelStaffDetail): FactRow[] {
  if (!("internalNotes" in hotel)) return [];
  const rating =
    hotel.internalRating === null
      ? []
      : [{ key: "rating", label: "Our rating", value: `${hotel.internalRating} of 5` }];
  const notes = hotel.internalNotes
    ? [{ key: "notes", label: "Our notes", value: hotel.internalNotes }]
    : [];
  return [...rating, ...notes];
}

export interface HotelTeamPanelProps {
  readonly hotelId: string;
  readonly hotel: HotelStaffDetail;
}

/**
 * What only the team may see of a hotel (Admin-Hotel's dashed panel): the people to ring, AMPM's rating and
 * notes, and the hotel's booking terms, each only when the response carries it for this reader (D-171).
 * Nothing at all when none does.
 *
 *   <HotelTeamPanel hotelId={id} hotel={hotel} />
 */
export function HotelTeamPanel({ hotelId, hotel }: HotelTeamPanelProps) {
  const facts = [...notesFacts(hotel), ...bookingTermFacts(hotel)];
  const contacts = "contacts" in hotel ? hotel.contacts : null;
  if (!contacts && facts.length === 0) return null;
  return (
    <InternalPanel testID="hotel-contacts-column">
      <Stack gap={4}>
        {contacts ? <HotelContacts hotelId={hotelId} contacts={contacts} /> : null}
        {contacts && facts.length > 0 ? <Divider /> : null}
        {facts.length > 0 ? (
          <Stack gap={2}>
            <Text variant="subheading" accessibilityRole="header">
              Terms and notes
            </Text>
            <FactRows items={facts} testID="hotel-team-facts" />
          </Stack>
        ) : null}
      </Stack>
    </InternalPanel>
  );
}
