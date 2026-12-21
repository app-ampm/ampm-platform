import { View } from "react-native";

import { useDestinations, useHotel } from "@ampm/api-client";
import { figureText, formatDay, type HotelDetailView } from "@ampm/core";
import { Artwork, Callout, Card, Row, sceneFor, Skeleton, Stack, Text } from "@ampm/ui";

import { HotelPhoto } from "../hotels/hotel-photo";
import { RequestLinks, RequestSendButton } from "./request-send";
import type { AddHotelsProps, RequestFormProps } from "./request-wedding-card";

/** "Fateh Sagar, Udaipur. Holds 600." from what the catalogue knows. */
function hotelLine(hotel: HotelDetailView): string {
  const { capacity } = hotel.summary;
  return capacity
    ? `${hotel.destination.name}. Holds ${figureText(capacity.max)}.`
    : hotel.destination.name;
}

/** Rates AMPM has not checked for a while: said here, since the couple is about to rely on them. */
function OldRatesNote({ hotel }: { readonly hotel: HotelDetailView }) {
  const { ratesFreshness, ratesAsOf } = hotel.summary;
  if (ratesFreshness !== "stale") return null;
  return (
    <Callout
      kind="info"
      title={`These rates are ${ratesAsOf ? `from ${formatDay(ratesAsOf)}` : "old"}. We’ll check them at the same time.`}
    />
  );
}

/** The hotel the request opened with: its picture, its name and where it is. */
function MainHotel({ hotelId }: { readonly hotelId: string }) {
  const hotel = useHotel(hotelId);
  if (hotel.isPending) return <Skeleton className="h-64 w-full rounded-xl" />;
  if (!hotel.data) return <Text tone="muted">This hotel is no longer listed.</Text>;
  return (
    <>
      <HotelPhoto hotel={hotel.data} className="h-48 w-full rounded-lg" />
      <View className="px-2">
        <Text variant="heading" accessibilityRole="header" className="text-3xl">
          {hotel.data.name}
        </Text>
        <Text tone="muted">{hotelLine(hotel.data)}</Text>
      </View>
      <OldRatesNote hotel={hotel.data} />
    </>
  );
}

/** Another hotel in the same request, as a line with a small picture. */
function OtherHotel({ hotelId }: { readonly hotelId: string }) {
  const { data: hotel } = useHotel(hotelId);
  if (!hotel) return null;
  return (
    <Row gap={3} align="center">
      <HotelPhoto hotel={hotel} className="h-12 w-16 rounded" />
      <View className="min-w-0 flex-1">
        <Text weight="extrabold" numberOfLines={1}>
          {hotel.name}
        </Text>
        <Text variant="bodySmall" tone="muted">
          {hotel.destination.name}
        </Text>
      </View>
    </Row>
  );
}

/** Help choosing: the place's own drawing, and what happens once it is sent. */
function PlaceToChooseIn({ destinationId }: { readonly destinationId: string | null }) {
  const place = useDestinations().data?.items.find(({ id }) => id === destinationId);
  return (
    <>
      <Artwork
        name={sceneFor(place?.name ?? "", destinationId ?? "")}
        className="h-48 w-full rounded-lg"
      />
      <View className="gap-1 px-2">
        <Text variant="heading" accessibilityRole="header" className="text-3xl">
          {place ? `Hotels in ${place.name}` : "Which place?"}
        </Text>
        <Text tone="muted">
          Our hotel team suggests hotels in a chat with you, then asks the ones you like.
        </Text>
      </View>
    </>
  );
}

function RequestTargetCard({ form }: RequestFormProps) {
  const { target } = form.state;
  if (target.kind === "choose") return <PlaceToChooseIn destinationId={target.destinationId} />;
  const [first, ...others] = target.hotelIds;
  if (!first)
    return (
      <Text tone="muted" className="px-2">
        Choose the hotels to ask, and they stand here.
      </Text>
    );
  return (
    <>
      <MainHotel hotelId={first} />
      {others.length > 0 ? (
        <Stack gap={2.5} className="px-2">
          {others.map((id) => (
            <OtherHotel key={id} hotelId={id} />
          ))}
        </Stack>
      ) : null}
    </>
  );
}

/** Beside the form at a desk (Portal-Ask): who is being asked, and sending it. */
export function RequestSideCard({ form, onAddHotels }: AddHotelsProps) {
  return (
    <Card tone="paper" className="gap-3.5 p-4.5 pb-6 md:p-4.5 md:pb-6" testID="request-side">
      <RequestTargetCard form={form} />
      <RequestSendButton form={form} size="lg" />
      <Text variant="bodySmall" tone="muted" className="px-2 text-md">
        {form.needs ?? "AMPM’s hotel team answers you here."}
      </Text>
      <RequestLinks form={form} onAddHotels={onAddHotels} className="px-2" />
    </Card>
  );
}
