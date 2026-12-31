import { PhotoHero, Button, Card, Columns, Screen, Stack, Text, placePhoto } from "@ampm/ui";

import { BackLink } from "@/components/back-link";

import type { DestinationPageProps } from "./destination-screen";
import { HelpMeChooseButton } from "./hotel-actions";
import { hotelCountLabel } from "./hotels.format";
import { NOT_WRITTEN_YET, placeWhere, showCountLabel } from "./places.format";

/** The place's photograph across the page, its name at the foot. */
function PlacePicture({ place }: Pick<DestinationPageProps, "place">) {
  const where = placeWhere(place);
  return (
    <PhotoHero
      photo={placePhoto(place.name)}
      className="min-h-96 rounded-lg p-7 lg:min-h-112 lg:p-10"
      testID="destination-photo"
    >
      <Text variant="title" accessibilityRole="header" className="text-6xl">
        {place.name}
      </Text>
      {where ? <Text className="pt-1 text-lg">{where}</Text> : null}
    </PhotoHero>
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

/** How many hotels AMPM has here and the page's one main action, on the raised card. */
function PlaceHotels({ place, hotels }: Omit<DestinationPageProps, "onBack">) {
  return (
    <Card tone="peacock" className="grow gap-4 rounded-3xl md:px-7 md:py-5.5">
      <Stack gap={1}>
        <Text weight="semibold">Hotels you can open here</Text>
        <Text variant="title" accessibilityRole="text" className="text-4xl">
          {hotelCountLabel(place.hotelCount, false)}
        </Text>
      </Stack>
      <Button
        fullWidth
        {...hotels}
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
export function DestinationDesk({ place, onBack, hotels }: DestinationPageProps) {
  return (
    <Screen width="split" testID="destination">
      <BackLink label="All places" onPress={onBack} />
      <PlacePicture place={place} />
      {place.description ? <Text className="max-w-3xl text-lg">{place.description}</Text> : null}
      <Columns ratios={[4, 4, 3]} at="md" gap={5} align="stretch">
        <PlaceNote title="When to go" text={place.bestSeason} />
        <PlaceNote title="Getting there" text={place.gettingThere} />
        <PlaceHotels place={place} hotels={hotels} />
      </Columns>
    </Screen>
  );
}
