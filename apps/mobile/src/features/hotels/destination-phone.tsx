import { View } from "react-native";

import { Artwork, Button, Icon, Stack, Text, sceneFor } from "@ampm/ui";

import { PicturePage } from "@/components/picture-page";

import type { DestinationPageProps } from "./destination-screen";
import { HelpMeChooseButton } from "./hotel-actions";
import { NOT_WRITTEN_YET, placeWhere, showCountLabel } from "./places.format";

/** When to go, where the weather is: AMPM's own words, on deep peacock. */
function WhenToGo({ text }: { readonly text: string }) {
  return (
    <View className="on-peacock flex-row items-center gap-3 rounded-lg bg-surface px-4 py-3.5">
      <Icon name="sun" />
      <Stack gap={1} className="flex-1">
        <Text weight="bold">When to go</Text>
        <Text className="text-md">{text}</Text>
      </Stack>
    </View>
  );
}

/** One line of what there is to know, under a rule. */
function PlaceFact({ label, text }: { readonly label: string; readonly text: string }) {
  return (
    <Stack gap={1} className="border-t border-subtle py-3">
      <Text weight="bold" className="text-md">
        {label}
      </Text>
      <Text tone="muted" className="text-md">
        {text}
      </Text>
    </Stack>
  );
}

/** The place's name and where in India it is. */
function PlaceName({ place }: Pick<DestinationPageProps, "place">) {
  const where = placeWhere(place);
  return (
    <Stack gap={1}>
      <Text variant="title" accessibilityRole="header" className="text-5xl">
        {place.name}
      </Text>
      {where ? (
        <Text weight="semibold" tone="muted">
          {where}
        </Text>
      ) : null}
    </Stack>
  );
}

/** A place on a phone (App-Place): its picture, and what there is to know on the paper sheet below. */
export function DestinationPhone({ place, onBack, onShowHotels }: DestinationPageProps) {
  return (
    <PicturePage
      sheet="paper"
      height="lg"
      picture={<Artwork name={sceneFor(place.name)} className="absolute inset-0" />}
      controls={
        <Button
          variant="paper"
          size="sm"
          icon="arrow-left"
          accessibilityLabel="Back to places"
          onPress={onBack}
        />
      }
      testID="destination"
    >
      <PlaceName place={place} />
      {place.description ? <Text>{place.description}</Text> : null}
      {place.bestSeason ? <WhenToGo text={place.bestSeason} /> : null}
      <View>
        {place.bestSeason ? null : <PlaceFact label="When to go" text={NOT_WRITTEN_YET} />}
        <PlaceFact label="Getting there" text={place.gettingThere ?? NOT_WRITTEN_YET} />
      </View>
      <Button
        size="lg"
        fullWidth
        onPress={onShowHotels}
        disabled={place.hotelCount === 0}
        testID="destination-show-hotels"
      >
        {showCountLabel(place.hotelCount)}
      </Button>
      <HelpMeChooseButton destinationId={place.id} fullWidth />
    </PicturePage>
  );
}
