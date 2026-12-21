import { View } from "react-native";

import { Artwork, Button, Card, Text } from "@ampm/ui";

import { firstName } from "./portal.format";
import type { VenueSearch } from "./use-venue-search";
import { VenueSearchFields } from "./venue-search-fields";

export interface VenueHeroProps {
  readonly name: string;
  readonly search: VenueSearch;
}

/** The three choices and the gold button in one bar, across the foot of the picture. */
function VenueSearchBar({ search }: { readonly search: VenueSearch }) {
  return (
    <Card
      tone="paper"
      padding="none"
      className="flex-row items-center p-2 md:rounded-full"
      testID="venue-search"
    >
      <VenueSearchFields search={search} look="bar" />
      <Button size="lg" onPress={search.show} className="flex-1 self-stretch" testID="venue-show">
        {search.showLabel}
      </Button>
    </Card>
  );
}

/** The home at a desk: the palace on the water, the question over it and the search across its foot. */
export function VenueHero({ name, search }: VenueHeroProps) {
  const first = firstName(name);
  return (
    <View className="min-h-96 justify-between gap-16 overflow-hidden rounded-3xl p-8 lg:gap-24 lg:p-10">
      {/* The picture fills the card behind the words, so it stands out of the layout's flow. */}
      <Artwork name="wide-front" className="absolute inset-0" />
      <Text variant="display" accessibilityRole="header" className="max-w-80 text-5.5xl">
        {first ? `Where will it happen, ${first}?` : "Where will it happen?"}
      </Text>
      <VenueSearchBar search={search} />
    </View>
  );
}
