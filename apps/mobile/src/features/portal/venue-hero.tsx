import { View } from "react-native";

import { Artwork, Button, Card, Columns, Text } from "@ampm/ui";

import { firstName } from "./portal.format";
import type { VenueSearch } from "./use-venue-search";
import { VenueSearchFields } from "./venue-search-fields";

export interface VenueHeroProps {
  readonly name: string;
  readonly search: VenueSearch;
}

/** The three choices and the gold button across the foot of the picture: one bar, two rows on a tablet. */
function VenueSearchBar({ search }: { readonly search: VenueSearch }) {
  return (
    <Card tone="paper" padding="none" className="p-2 lg:rounded-full" testID="venue-search">
      <Columns ratios={[3, 1]} gap={2}>
        <View className="flex-row items-center">
          <VenueSearchFields search={search} look="bar" />
        </View>
        <Button size="lg" fullWidth onPress={search.show} className="flex-1" testID="venue-show">
          {search.showLabel}
        </Button>
      </Columns>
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
