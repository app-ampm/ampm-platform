import { Button, Card } from "@ampm/ui";

import type { VenueSearch } from "./use-venue-search";
import { VenueSearchFields } from "./venue-search-fields";

/** The home's search on a phone: the three choices on paper, then the gold button that shows the hotels. */
export function VenueSearchCard({ search }: { readonly search: VenueSearch }) {
  return (
    <Card tone="paper" padding="none" className="gap-1 px-3.5 pb-3.5 pt-3" testID="venue-search">
      <VenueSearchFields search={search} look="row" />
      <Button fullWidth onPress={search.show} className="mt-2" testID="venue-show">
        {search.showLabel}
      </Button>
    </Card>
  );
}
