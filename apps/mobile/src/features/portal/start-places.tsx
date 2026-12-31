import { useDestinations } from "@ampm/api-client";
import { countWord } from "@ampm/core";
import { Grid, Link, Section, useLayoutAt } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { PlaceCard } from "../hotels/place-card";

/** One row at a desk, two down a phone; the places page has the rest. */
const SHOWN = { desk: 3, phone: 2 } as const;

/** "Where to start": the places AMPM has hotels in, each opening its own page (AStart, CP-02). */
export function StartPlaces() {
  const link = usePageLink();
  const isDesk = useLayoutAt("md");
  const places = useDestinations().data?.items ?? [];
  if (places.length === 0) return null;
  return (
    <Section
      title="Where to start"
      trailing={
        <Link href="/hotels/destinations" variant="standalone" testID="all-places-link">
          {places.length > 1 ? `All ${countWord(places.length)} places` : "See the place"}
        </Link>
      }
      testID="start-places"
    >
      <Grid columns={{ base: 1, md: 3, lg: 3 }} gap={isDesk ? 6 : 4}>
        {places.slice(0, isDesk ? SHOWN.desk : SHOWN.phone).map((item) => (
          <PlaceCard
            key={item.id}
            item={item}
            {...link({
              pathname: "/hotels/destinations/[id]",
              params: { id: item.id, name: item.name },
            })}
          />
        ))}
      </Grid>
    </Section>
  );
}
