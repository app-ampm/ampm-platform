import { useRouter } from "expo-router";
import { View } from "react-native";

import { Button, Card, ListItem, Row, Skeleton, StatusChip, Text } from "@ampm/ui";

import { compareHref } from "@/navigation/discovery-tabs";

import { HotelPhoto } from "../hotels/hotel-photo";
import { yourHotelsTitle } from "./saved-status.format";
import type { YourHotel, YourHotels } from "./use-your-hotels";

/** The home shows the latest three; the rest are a press away on the shortlist. */
const SHOWN = 3;

function HotelRow({ entry, status }: YourHotel) {
  const router = useRouter();
  const { hotel } = entry;
  return (
    <ListItem
      tone="plain"
      title={hotel.name}
      subtitle={status.line}
      leading={<HotelPhoto hotel={hotel} className="h-13 w-16 rounded" />}
      trailing={<StatusChip label={status.chip.label} tone={status.chip.tone} />}
      accessibilityLabel={`${hotel.name}. ${status.line}`}
      onPress={() => router.push({ pathname: "/hotels/[id]", params: { id: hotel.id } })}
      className="min-h-18"
      testID={`your-hotel-${hotel.id}`}
    />
  );
}

function CardHeading({ yours }: { readonly yours: YourHotels }) {
  const router = useRouter();
  const href = compareHref(yours.saved);
  const canCompare = href !== "/hotels/saved";
  return (
    <Row gap={3} justify="between" align="center" className="pb-3">
      <Text variant="heading">{yourHotelsTitle(yours.saved.length)}</Text>
      <Button
        variant="secondary"
        size="sm"
        onPress={() => router.push(href)}
        testID="your-hotels-link"
      >
        {canCompare ? "Compare them" : "See all"}
      </Button>
    </Row>
  );
}

export interface YourHotelsCardProps {
  readonly yours: YourHotels;
  readonly className?: string | undefined;
}

/**
 * The hotels the client kept, on the home at a desk: a paper card with a row each, what the hotel said
 * about their dates and the same as a chip.
 */
export function YourHotelsCard({ yours, className }: YourHotelsCardProps) {
  if (yours.isPending) {
    return (
      <View testID="your-hotels-loading" accessible accessibilityLabel="Loading your hotels">
        <Skeleton className="h-80 w-full rounded-3xl" />
      </View>
    );
  }
  if (yours.hotels.length === 0) return null;
  return (
    <Card tone="paper" padding="lg" className={className} testID="your-hotels">
      <CardHeading yours={yours} />
      {yours.hotels.slice(0, SHOWN).map((hotel) => (
        <HotelRow key={hotel.entry.id} {...hotel} />
      ))}
    </Card>
  );
}
