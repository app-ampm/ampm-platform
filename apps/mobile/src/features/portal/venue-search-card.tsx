import { Button, Card, useLayoutAt } from "@ampm/ui";

import type { VenueSearch } from "./use-venue-search";
import { VenueSearchFields } from "./venue-search-fields";

/** The home's search on the ivory card (AHomeSub): the three choices and the dark button, across a desk, down a phone. */
export function VenueSearchCard({ search }: { readonly search: VenueSearch }) {
  const isBar = useLayoutAt("md");
  return (
    <Card
      tone="ivory"
      padding="none"
      className={isBar ? "flex-row items-center gap-3 p-3" : "flex-row flex-wrap gap-1 p-2"}
      testID="venue-search"
    >
      <VenueSearchFields search={search} look={isBar ? "bar" : "row"} />
      <Button
        fullWidth={!isBar}
        {...search.results}
        className={isBar ? "min-h-13 self-center" : "m-2 min-h-13 w-full shrink"}
        testID="venue-show"
      >
        {search.showLabel}
      </Button>
    </Card>
  );
}
