import { View } from "react-native";

import { Artwork, Button, Card, Columns, Screen, Stack, Text, sceneFor } from "@ampm/ui";

import { BackLink } from "@/components/back-link";

import type { DestinationPageProps } from "./destination-screen";
import { HelpMeChooseButton } from "./hotel-actions";
import { hotelCountLabel } from "./hotels.format";
import { NOT_WRITTEN_YET, placeWhere, showCountLabel } from "./places.format";

/** The place's picture across the page, its name on a midnight plate at the foot. */
function PlacePicture({ place }: Pick<DestinationPageProps, "place">) {
  const where = placeWhere(place);
  const scene = sceneFor(place.name);
  return (
    <View className="h-96 justify-end overflow-hidden rounded-3xl p-7 lg:h-112">
      {/* The picture fills the card behind the plate, so it stands out of the layout's flow. */}
      <Artwork name={scene === "lake" ? "wide-front" : scene} className="absolute inset-0" />
      <View className="self-start rounded-2xl bg-surface px-7 pb-4.5 pt-3.5">
        <Text variant="title" accessibilityRole="header" className="text-6xl">
          {place.name}
        </Text>
        {where ? <Text weight="semibold">{where}</Text> : null}
      </View>
    </View>
  );
}

function PlaceNote({ title, text }: { readonly title: string; readonly text: string | null }) {
  return (
    <Card tone="paper" className="grow gap-3 rounded-3xl md:px-7 md:py-5.5">
      <Text variant="heading" accessibilityRole="header" className="text-2xl">
        {title}
      </Text>
      <Text tone={text ? "body" : "muted"}>{text ?? NOT_WRITTEN_YET}</Text>
    </Card>
  );
}

/** How many hotels AMPM has here and the page's one main action, on the chosen place's deep peacock. */
function PlaceHotels({ place, onShowHotels }: Omit<DestinationPageProps, "onBack">) {
  return (
    <Card tone="peacock" className="grow gap-4 rounded-3xl md:px-7 md:py-5.5">
      <Stack gap={1}>
        <Text weight="semibold">Hotels you can open here</Text>
        <Text variant="title" className="text-4xl">
          {hotelCountLabel(place.hotelCount, false)}
        </Text>
      </Stack>
      <Button
        fullWidth
        onPress={onShowHotels}
        disabled={place.hotelCount === 0}
        testID="destination-show-hotels"
      >
        {showCountLabel(place.hotelCount)}
      </Button>
      <HelpMeChooseButton destinationId={place.id} fullWidth />
    </Card>
  );
}

/** A place at a desk (Portal-Place): the picture, what it is like, and three cards under it. */
export function DestinationDesk({ place, onBack, onShowHotels }: DestinationPageProps) {
  return (
    <Screen width="split" testID="destination">
      <BackLink label="All places" onPress={onBack} />
      <PlacePicture place={place} />
      {place.description ? <Text className="max-w-3xl text-lg">{place.description}</Text> : null}
      <Columns ratios={[4, 4, 3]} at="md" gap={5} align="stretch">
        <PlaceNote title="When to go" text={place.bestSeason} />
        <PlaceNote title="Getting there" text={place.gettingThere} />
        <PlaceHotels place={place} onShowHotels={onShowHotels} />
      </Columns>
    </Screen>
  );
}
