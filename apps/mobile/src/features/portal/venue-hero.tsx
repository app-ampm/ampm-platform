import { View } from "react-native";

import { PhotoHero, Button, Card, Columns, Text } from "@ampm/ui";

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
        <Button size="lg" fullWidth {...search.results} className="flex-1" testID="venue-show">
          {search.showLabel}
        </Button>
      </Columns>
    </Card>
  );
}

/** The palace on the water stays, however wide the page is. */
const FRAME = { left: 50, top: 66 } as const;

/** The home at a desk (AHotels): the lake at dusk, with the question and the search at its foot. */
export function VenueHero({ name, search }: VenueHeroProps) {
  const first = firstName(name);
  return (
    <PhotoHero
      photo="lake"
      frame={FRAME}
      className="min-h-112 rounded-lg p-8 lg:p-10"
      testID="venue-hero"
    >
      <View className="gap-6">
        <Text variant="display" accessibilityRole="header" className="max-w-2xl text-5.5xl">
          {first ? `Where will it happen, ${first}?` : "Where will it happen?"}
        </Text>
        <VenueSearchBar search={search} />
      </View>
    </PhotoHero>
  );
}
