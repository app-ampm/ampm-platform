import { useState } from "react";

import { useHotels } from "@ampm/api-client";
import type { DestinationBrowseItem, WeddingDetailsView } from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { hotelCountLabel } from "../hotels/hotels.format";
import { ANY, guestOptions, showHotelsLabel } from "../hotels/search.format";
import { useWeddingFacts } from "../hotels/use-wedding-facts";

/** The first place the client named for their wedding that AMPM has hotels in: "Udaipur" of "Udaipur or Goa". */
export function preferredPlace(
  places: readonly DestinationBrowseItem[],
  wedding: Pick<WeddingDetailsView, "preferredLocations"> | undefined,
): string | null {
  const named = wedding?.preferredLocations?.toLowerCase();
  if (!named) return null;
  const found = places
    .map((place) => ({ id: place.id, at: named.indexOf(place.name.toLowerCase()) }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => a.at - b.at);
  return found[0]?.id ?? null;
}

/** What the client last chose, over what AMPM already knows about their wedding. */
function useVenueChoices(canAsk: boolean) {
  const { places: items, wedding, dates, guests: told } = useWeddingFacts(canAsk);
  const [place, setPlace] = useState<string | null>(null);
  const [guests, setGuests] = useState<string | null>(null);
  return {
    items,
    told,
    dates: dates ?? "Not decided yet",
    place: place ?? preferredPlace(items, wedding) ?? ANY,
    guests: guests ?? (told ? String(told) : ANY),
    setPlace,
    setGuests,
  };
}

/** The hotels these choices find, for the button's count; it also has them ready for the search. */
function useFoundHotels(place: string, guests: string) {
  const hotels = useHotels({
    destinationId: place === ANY ? undefined : place,
    minGuestCapacity: guests === ANY ? undefined : Number(guests),
  });
  if (hotels.isPending || hotels.isError) return null;
  return { count: hotels.items.length, hasMore: hotels.hasMore };
}

/**
 * The home's search (CP-01): the place, the dates and the guests, filled in from the wedding the client
 * described and their latest enquiry, and changed one at a time. The dates belong to the wedding, so
 * changing them opens the wedding's own page; the place and the guests narrow the search.
 */
export function useVenueSearch(canAsk: boolean) {
  const link = usePageLink();
  const choices = useVenueChoices(canAsk);
  const { place, guests, items, told } = choices;
  const found = useFoundHotels(place, guests);
  const params = {
    ...(place === ANY ? {} : { destinationId: place }),
    ...(guests === ANY ? {} : { guests }),
  };
  return {
    place,
    guests,
    dates: choices.dates,
    setPlace: choices.setPlace,
    setGuests: choices.setGuests,
    places: [
      { value: ANY, label: "Anywhere" },
      ...items.map((item) => ({
        value: item.id,
        label: item.name,
        description: hotelCountLabel(item.hotelCount, false),
      })),
    ] satisfies readonly SelectOption<string>[],
    guestCounts: guestOptions(told),
    showLabel: showHotelsLabel(found),
    /** Where the wedding's days are filled in. */
    datesPage: link("/portal/wedding/details"),
    /** What the search finds, on the hotels page. */
    results: link({ pathname: "/hotels", params }),
  };
}

export type VenueSearch = ReturnType<typeof useVenueSearch>;
