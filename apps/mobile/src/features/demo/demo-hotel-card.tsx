import { useRouter } from "expo-router";
import { View } from "react-native";

import type { HotelView } from "@ampm/core";
import { Button, Card, Text } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { HotelPhoto } from "../hotels/hotel-photo";
import { HotelPrice } from "../hotels/hotel-price";
import { holdsLabel } from "../hotels/hotels.format";

interface DemoHotelProps {
  readonly hotel: HotelView;
  readonly onOpen: () => void;
}

/** A phone's row: the picture down the left, then the place, the hotel, its size and its price. */
function PhoneHotel({ hotel, onOpen }: DemoHotelProps) {
  const holds = holdsLabel(hotel.summary.capacity);
  return (
    <Card
      tone="paper"
      padding="none"
      onPress={onOpen}
      accessibilityLabel={`${hotel.name}, ${hotel.destination.name}`}
      className="flex-row"
      testID={`demo-hotel-${hotel.id}`}
    >
      <HotelPhoto hotel={hotel} className="min-h-32 w-28 rounded-none" />
      <View className="flex-1 justify-center gap-0.5 px-3.5 py-3">
        <Text variant="heading">{hotel.destination.name}</Text>
        <Text weight="extrabold" tone="primary" className="text-md">
          {hotel.name}
        </Text>
        {holds ? <Text variant="bodySmall">{holds}</Text> : null}
        <HotelPrice range={hotel.summary.priceRange} className="text-sm" />
      </View>
    </Card>
  );
}

/** A desk's card: the picture with the place on it, then the hotel and the way in. */
function DeskHotel({ hotel, onOpen }: DemoHotelProps) {
  const holds = holdsLabel(hotel.summary.capacity);
  return (
    <Card tone="paper" padding="none" className="flex-1" testID={`demo-hotel-${hotel.id}`}>
      <View>
        <HotelPhoto hotel={hotel} className="h-64 w-full rounded-none" />
        {/* The place stands on the picture's corner. */}
        <View className="on-night absolute bottom-3.5 left-5 rounded-full bg-surface px-4.5 py-1.5">
          <Text variant="heading">{hotel.destination.name}</Text>
        </View>
      </View>
      <View className="flex-1 gap-1 p-6 pt-4.5">
        <Text variant="heading" className="text-3xl">
          {hotel.name}
        </Text>
        {holds ? <Text tone="muted">{holds}</Text> : null}
        <View className="flex-1 pb-3.5 pt-1.5">
          <HotelPrice range={hotel.summary.priceRange} className="text-xl" />
        </View>
        <Button
          variant="ink"
          fullWidth
          onPress={onOpen}
          accessibilityLabel={`Look inside ${hotel.name}`}
        >
          Look inside
        </Button>
      </View>
    </Card>
  );
}

/** One of the demo's hotels (App-Demo, Portal-Demo), opening its page. */
export function DemoHotelCard({ hotel }: { readonly hotel: HotelView }) {
  const router = useRouter();
  const { isWide } = useWindowClass();
  const onOpen = () => router.push({ pathname: "/hotels/[id]", params: { id: hotel.id } });
  return isWide ? (
    <DeskHotel hotel={hotel} onOpen={onOpen} />
  ) : (
    <PhoneHotel hotel={hotel} onOpen={onOpen} />
  );
}
