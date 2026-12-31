import { useSavedHotels } from "@ampm/api-client";
import { HOTEL_COMPARE_MAX, HOTEL_COMPARE_MIN } from "@ampm/core";
import { Button, Card, Row, Text } from "@ampm/ui";

import { compareHref } from "@/navigation/discovery-tabs";
import { usePageLink } from "@/navigation/use-page-link";

import { RequestForHotelsButton } from "./hotel-actions";
import { hotelCountLabel } from "./hotels.format";

/**
 * What the client has kept so far, at the foot of the search at a desk (AHotels), with the two things to do about it: ask
 * the hotels about the dates, and see them side by side.
 */
export function SavedHotelsBar() {
  const link = usePageLink();
  const saved = useSavedHotels();
  if (saved.items.length === 0) return null;
  const hotels = saved.items.slice(0, HOTEL_COMPARE_MAX).map(({ hotel }) => hotel);
  return (
    <Card
      tone="ivory"
      padding="none"
      className="flex-row flex-wrap items-center justify-between gap-4 py-4 pl-7 pr-4"
      testID="saved-hotels-bar"
    >
      <Text className="min-w-52 flex-1 text-md">
        <Text weight="bold" className="text-md">
          {`${hotelCountLabel(saved.items.length, saved.hasMore)} saved. `}
        </Text>
        {hotels.map(({ name }) => name).join(", ")}
      </Text>
      <Row gap={2.5}>
        <RequestForHotelsButton
          hotelIds={hotels.map(({ id }) => id)}
          label="Ask about your dates"
          testID="saved-bar-ask"
        />
        {saved.items.length >= HOTEL_COMPARE_MIN ? (
          <Button {...link(compareHref(saved.items))} testID="saved-bar-compare">
            Compare
          </Button>
        ) : null}
      </Row>
    </Card>
  );
}
