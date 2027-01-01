import { View } from "react-native";

import { useHotels } from "@ampm/api-client";
import type { DestinationDetailView, HotelView } from "@ampm/core";
import { Link, ListItem, QueryErrorState, Section, Skeleton, Text, useLayoutAt } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { usePageLink } from "@/navigation/use-page-link";

import { HotelPhoto } from "./hotel-photo";
import { HotelPrice, HotelRateDay } from "./hotel-price";
import { cardSpoken, hotelFacts } from "./search.format";

/** The first few; the search has all of them. */
const SHOWN = 4;
const PICTURE = "h-13 w-16 rounded md:h-15.5 md:w-21";
const LOADING = ["first", "second", "third"] as const;

function PlaceHotelRow({ hotel }: { readonly hotel: HotelView }) {
  const link = usePageLink();
  const isDesk = useLayoutAt("md");
  const rate = (
    <View
      className={
        isDesk ? "items-end gap-0.5" : "max-w-full flex-row flex-wrap items-center gap-x-3"
      }
    >
      <HotelPrice range={hotel.summary.priceRange} align={isDesk ? "end" : "line"} />
      <HotelRateDay summary={hotel.summary} />
    </View>
  );
  return (
    <ListItem
      tone="plain"
      title={hotel.name}
      subtitle={hotelFacts(hotel)}
      leading={<HotelPhoto hotel={hotel} className={PICTURE} isSmall />}
      trailing={isDesk ? rate : null}
      footer={isDesk ? null : rate}
      showChevron
      accessibilityLabel={`${hotel.name}. ${cardSpoken(hotel, null, new Date())}`}
      {...link({ pathname: "/hotels/[id]", params: { id: hotel.id } })}
      testID={`place-hotel-${hotel.id}`}
    />
  );
}

/** The rows in every state; the page itself has already said that the person may open this place. */
function PlaceHotelRows({ placeId }: { readonly placeId: string }) {
  const hotels = useHotels({ destinationId: placeId });
  if (hotels.isPending)
    return (
      <View className="gap-3" testID="place-hotels-loading">
        {LOADING.map((key) => (
          <Skeleton key={key} className="h-15.5 w-full" />
        ))}
      </View>
    );
  if (hotels.isError)
    return <QueryErrorState error={hotels.error} onRetry={() => void hotels.refetch()} />;
  return (
    <RowList>
      {hotels.items.slice(0, SHOWN).map((hotel) => (
        <PlaceHotelRow key={hotel.id} hotel={hotel} />
      ))}
    </RowList>
  );
}

/** A place's hotels on its page (ADest): the first four, and the way to all of them in the search. */
export function DestinationHotels({ place }: { readonly place: DestinationDetailView }) {
  const { id, name, hotelCount } = place;
  if (hotelCount === 0)
    return (
      <Section title={`Hotels in ${name}`}>
        <Text>No hotels here yet.</Text>
      </Section>
    );
  return (
    <Section
      title={`Hotels in ${name}`}
      trailing={
        <Link
          href={`/hotels?destinationId=${id}`}
          variant="standalone"
          accessibilityLabel={
            hotelCount === 1 ? `Search the hotels in ${name}` : `See all ${hotelCount} in ${name}`
          }
          testID="destination-show-hotels"
        >
          {hotelCount === 1 ? "Search here" : `See all ${hotelCount}`}
        </Link>
      }
    >
      <PlaceHotelRows placeId={id} />
    </Section>
  );
}
