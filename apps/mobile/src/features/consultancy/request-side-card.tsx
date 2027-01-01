import { View } from "react-native";

import { useDestinations, useHotel } from "@ampm/api-client";
import { countWord, formatNearDay, type HotelDetailView } from "@ampm/core";
import {
  Button,
  Card,
  NumberedList,
  Photo,
  placePhoto,
  Skeleton,
  Text,
  useLayoutAt,
} from "@ampm/ui";

import { HotelPhoto } from "../hotels/hotel-photo";
import { AFTER_A_DEMO, afterSending, askedHotelLine } from "./assistance-request.form";
import type { AddHotelsProps, RequestFormProps } from "./request-form.types";
import { RequestPart } from "./request-part";
import { RequestSend } from "./request-send";

const PICTURE = "h-18 w-24 shrink-0 rounded";

/** Rates AMPM has not checked for a while: said here, since the couple is about to rely on them. */
function oldRates({ summary }: HotelDetailView): string | null {
  if (summary.ratesFreshness !== "stale") return null;
  const since = summary.ratesAsOf ? `from ${formatNearDay(summary.ratesAsOf, new Date())}` : "old";
  return `Its rates are ${since}, so we’ll check those too.`;
}

interface AskedHotelProps extends RequestFormProps {
  readonly hotelId: string;
}

/** One hotel being asked: its picture, what it holds, and the way to leave it out. */
function AskedHotel({ hotelId, form }: AskedHotelProps) {
  const hotel = useHotel(hotelId);
  if (hotel.isPending) return <Skeleton className="my-3.5 h-18 w-full" />;
  const name = hotel.data?.name ?? "A hotel no longer listed";
  const rates = hotel.data ? oldRates(hotel.data) : null;
  return (
    <View role="listitem" className="flex-row items-start gap-3.5 border-t border-subtle py-3.5">
      {hotel.data ? <HotelPhoto hotel={hotel.data} className={PICTURE} isSmall /> : null}
      <View className="min-w-0 flex-1">
        <Text variant="heading" aria-level={3} className="font-display-semibold text-2xl">
          {name}
        </Text>
        {hotel.data ? <Text className="text-sm">{askedHotelLine(hotel.data)}</Text> : null}
        {rates ? <Text className="text-sm">{rates}</Text> : null}
      </View>
      <Button
        variant="ghost"
        size="sm"
        icon="x"
        accessibilityLabel={`Don’t ask ${name}`}
        onPress={() => form.toggleHotel(hotelId)}
        className="-mr-3 -mt-2"
        testID={`request-leave-out-${hotelId}`}
      />
    </View>
  );
}

function AskedHotels({
  hotelIds,
  form,
  onAddHotels,
}: AddHotelsProps & { readonly hotelIds: readonly string[] }) {
  return (
    <View>
      <View role="list">
        {hotelIds.map((id) => (
          <AskedHotel key={id} hotelId={id} form={form} />
        ))}
      </View>
      {onAddHotels ? (
        <View className="items-start border-t border-subtle pt-1.5">
          <Button
            variant="link"
            size="sm"
            icon="plus"
            onPress={onAddHotels}
            testID="request-add-hotels"
          >
            Ask another hotel
          </Button>
        </View>
      ) : null}
    </View>
  );
}

/** Help choosing: the place's photograph over what happens once it is sent. */
function PlaceToChooseIn({ destinationId }: { readonly destinationId: string | null }) {
  const place = useDestinations().data?.items.find(({ id }) => id === destinationId);
  if (!place) return <Text className="text-md">Choose a place, and we suggest hotels there.</Text>;
  return <Photo name={placePhoto(place.name)} className="h-40 w-full rounded" />;
}

/** "You’re asking two hotels", or that AMPM helps to choose. */
function cardTitle({ state: { target }, isDemo }: RequestFormProps["form"]): string {
  if (target.kind === "choose") return "Help with choosing";
  const count = target.hotelIds.length;
  if (count === 0) return "Which hotels?";
  const hotels = count === 1 ? "one hotel" : `${countWord(count)} hotels`;
  return isDemo ? `You like ${hotels}` : `You’re asking ${hotels}`;
}

/** What happens once it is sent, in order: on the ivory card at a desk, the last part of a phone's page. */
export function WhatHappensNext({ form }: RequestFormProps) {
  const isDesk = useLayoutAt("lg");
  const steps = (form.isDemo ? AFTER_A_DEMO : afterSending(form.state.target)).map((title) => ({
    key: title,
    title,
  }));
  if (!isDesk)
    return (
      <RequestPart title="What happens next">
        <NumberedList look="plain" items={steps} />
      </RequestPart>
    );
  return (
    <View className="gap-2 pt-2.5">
      <Text weight="bold" accessibilityRole="header" aria-level={3} className="text-md">
        What happens next
      </Text>
      <NumberedList look="plain" items={steps} />
    </View>
  );
}

/**
 * The page's ivory card (AAsk): the hotels being asked, and, at a desk, what happens next and sending it. A phone
 * has those two at the page's foot.
 */
export function RequestSideCard({ form, onAddHotels }: AddHotelsProps) {
  const isDesk = useLayoutAt("lg");
  const { target } = form.state;
  return (
    <Card tone="ivory" className="gap-3.5 p-5 md:p-8" testID="request-side">
      <Text variant="heading" className="font-display-semibold lg:text-4xl">
        {cardTitle(form)}
      </Text>
      {target.kind === "choose" ? (
        <PlaceToChooseIn destinationId={target.destinationId} />
      ) : target.hotelIds.length > 0 ? (
        <AskedHotels hotelIds={target.hotelIds} form={form} onAddHotels={onAddHotels} />
      ) : (
        <Text className="text-md">Choose the hotels to ask, and they stand here.</Text>
      )}
      {isDesk ? (
        <>
          <WhatHappensNext form={form} />
          <RequestSend form={form} />
        </>
      ) : null}
    </Card>
  );
}
