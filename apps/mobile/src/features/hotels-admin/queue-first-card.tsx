import { useStaffHotel } from "@ampm/api-client";
import {
  listInWords,
  type HotelContactView,
  type HotelStaffDetail,
  type VerificationQueueItem,
} from "@ampm/core";
import { Button, Card, PhotoPlaceholder, Row, sceneFor, Text } from "@ampm/ui";

import { ContactButtons } from "@/components/contact-buttons";

import { checkedAgo } from "./hotels-list.format";
import { waitingAtHotel } from "./verification-queue.format";

/** Who to ring: the hotel's main contact, else the first with a phone; none for a role that sees none. */
function personToRing(hotel: HotelStaffDetail | undefined): HotelContactView | undefined {
  if (!hotel || !("contacts" in hotel)) return undefined;
  const reachable = hotel.contacts.filter(({ phone }) => phone !== null);
  return reachable.find(({ isPrimary }) => isPrimary) ?? reachable[0];
}

export interface QueueFirstCardProps {
  /** The row at the top of the queue. */
  readonly first: VerificationQueueItem;
  readonly items: readonly VerificationQueueItem[];
  /** Opens the record sheet for that hotel. */
  readonly onCheck: () => void;
}

/**
 * The hotel to start with, on the page's one gold card (Admin-Checks' "Call Aravalli first"): what waits
 * there, when it was last checked, who to ring, and Mark as checked. For the roles that record checks.
 *
 *   <QueueFirstCard first={items[0]} items={items} onCheck={open} />
 */
export function QueueFirstCard({ first, items, onCheck }: QueueFirstCardProps) {
  const hotel = useStaffHotel(first.hotelId);
  const person = personToRing(hotel.data);
  const waiting = listInWords(
    waitingAtHotel(items, first.hotelId).map((name) => name.toLowerCase()),
  );
  return (
    <Card tone="gold" className="gap-3 rounded-3xl p-6" testID="queue-first">
      <PhotoPlaceholder
        scene={sceneFor(first.destinationName, first.hotelId)}
        className="h-32 overflow-hidden rounded-xl"
      />
      <Text variant="heading" accessibilityRole="header">
        {hotel.isSuccess && !person
          ? `Start with ${first.hotelName}`
          : `Call ${first.hotelName} first`}
      </Text>
      <Text>
        {first.verifiedAt
          ? `To check: ${waiting}. Last checked ${checkedAgo(first.verifiedAt, new Date()).toLowerCase()}.`
          : `To check: ${waiting}.`}
      </Text>
      {person ? (
        <>
          <Text weight="bold">
            {person.roleTitle ? `Ask ${person.name}, ${person.roleTitle}.` : `Ask ${person.name}.`}
          </Text>
          <Row gap={2} wrap>
            <ContactButtons
              name={person.name}
              phone={person.phone}
              email={null}
              variants={["ink", "secondary"]}
              testID="queue-first"
            />
          </Row>
        </>
      ) : null}
      <Button
        variant={person ? "secondary" : "ink"}
        icon="check"
        fullWidth
        onPress={onCheck}
        testID="queue-first-check"
      >
        Mark as checked
      </Button>
    </Card>
  );
}
