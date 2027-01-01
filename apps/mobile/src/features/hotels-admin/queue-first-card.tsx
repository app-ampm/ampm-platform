import { useHotelRateCards, useStaffAccess, useStaffHotel } from "@ampm/api-client";
import type { HotelContactView, HotelStaffDetail } from "@ampm/core";
import { Button, Row, Stack, Text } from "@ampm/ui";

import { ContactButtons } from "@/components/contact-buttons";
import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { usePageLink } from "@/navigation/use-page-link";

import { askedRates } from "./queue-first-rates";
import type { HotelToCheck } from "./verification-queue.format";

/** Who to ring: the hotel's main contact, else the first with a phone; none for a role that sees none. */
function personToRing(hotel: HotelStaffDetail | undefined): HotelContactView | undefined {
  if (!hotel || !("contacts" in hotel)) return undefined;
  const reachable = hotel.contacts.filter(({ phone }) => phone !== null);
  return reachable.find(({ isPrimary }) => isPrimary) ?? reachable[0];
}

function RingFirst({ person }: { readonly person: HotelContactView }) {
  return (
    <Stack gap={2.5}>
      <Text weight="semibold">
        {person.roleTitle ? `Ask ${person.name}, ${person.roleTitle}.` : `Ask ${person.name}.`}
      </Text>
      <Row gap={2} wrap>
        <ContactButtons name={person.name} phone={person.phone} email={null} testID="queue-first" />
      </Row>
    </Stack>
  );
}

/** What clients are shown today, to read out to the hotel. */
function RatesNow({ hotelId }: { readonly hotelId: string }) {
  const rates = askedRates(useHotelRateCards(hotelId).data ?? []);
  return rates.length === 0 ? null : <FactRows isNarrow items={rates} testID="queue-first-rates" />;
}

export interface QueueFirstCardProps {
  /** The hotel at the top of the list. */
  readonly first: HotelToCheck;
  /** Opens the record sheet for that hotel. */
  readonly onCheck: () => void;
}

/**
 * The hotel to start with, on the page's one ivory card (AChecks): who to ring, what clients are told of its rates
 * today, and the two answers: still the same, or changed. For the roles that record checks.
 *
 *   <QueueFirstCard first={hotels[0]} onCheck={open} />
 */
export function QueueFirstCard({ first, onCheck }: QueueFirstCardProps) {
  const link = usePageLink();
  const canReadRates = useStaffAccess().can("hotels.rate_cards_rate_items.read");
  const person = personToRing(useStaffHotel(first.hotelId).data);
  const isRates = first.groups.includes("rates") && canReadRates;
  const params = { hotelId: first.hotelId };
  return (
    <Panel title={first.hotelName} tone="ivory" className="gap-4.5" testID="queue-first">
      <Text>{first.waiting}</Text>
      {isRates ? <RatesNow hotelId={first.hotelId} /> : null}
      {person ? <RingFirst person={person} /> : null}
      <Stack gap={2.5}>
        <Button variant="ink" fullWidth onPress={onCheck} testID="queue-first-check">
          Still the same, checked today
        </Button>
        <Button
          variant="secondary"
          fullWidth
          {...link(
            isRates
              ? { pathname: "/hotels-admin/[hotelId]/rates", params }
              : { pathname: "/hotels-admin/[hotelId]", params },
          )}
          testID="queue-first-changed"
        >
          {isRates ? "The rates changed" : "Something changed"}
        </Button>
      </Stack>
    </Panel>
  );
}
