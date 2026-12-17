import { useState } from "react";

import { useStaffHotels } from "@ampm/api-client";
import { FilterChip, Input, Row, Stack, Text } from "@ampm/ui";

/** How many matches the picker offers at once; the search narrows it. */
const SHOWN = 6;

/**
 * The hotel of an enquiry raised from a conversation about no hotel yet (D-225): a search of the active
 * catalogue, its first matches as chips, the chosen one selected. The server checks the client can
 * reach it, as their own request would.
 */
export function EnquiryHotelPicker({
  hotelId,
  onChoose,
}: {
  readonly hotelId: string | null;
  readonly onChoose: (id: string) => void;
}) {
  const [search, setSearch] = useState("");
  const q = search.trim();
  const hotels = useStaffHotels({ status: "active", limit: SHOWN, ...(q ? { q } : {}) });
  return (
    <Stack gap={2}>
      <Input
        label="Hotel"
        leadingIcon="search"
        value={search}
        onChangeText={setSearch}
        placeholder="Find a hotel"
        testID="raise-enquiry-hotel-search"
      />
      {hotels.items.length === 0 && !hotels.isPending ? (
        <Text variant="caption" tone="muted">
          No active hotel matches.
        </Text>
      ) : null}
      <Row gap={2} wrap>
        {hotels.items.slice(0, SHOWN).map((hotel) => (
          <FilterChip
            key={hotel.id}
            label={hotel.name}
            selected={hotel.id === hotelId}
            onPress={() => onChoose(hotel.id)}
            testID={`raise-enquiry-hotel-${hotel.id}`}
          />
        ))}
      </Row>
    </Stack>
  );
}
