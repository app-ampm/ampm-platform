import type { HotelView, SavedHotelView } from "@ampm/core";
import { Grid, Link, Section, useLayoutAt } from "@ampm/ui";

import { PhotoTile } from "@/components/photo-tile";
import { compareHref } from "@/navigation/discovery-tabs";
import { usePageLink } from "@/navigation/use-page-link";

import { HotelPhoto } from "../hotels/hotel-photo";
import { rateChip } from "../hotels/search.format";

/** One row at a desk; the rest are a press away on the shortlist. */
const SHOWN = 3;

function SavedHotel({ hotel }: { readonly hotel: HotelView }) {
  const link = usePageLink();
  const rate = rateChip(hotel.summary, new Date());
  return (
    <PhotoTile
      size="sm"
      picture={<HotelPhoto hotel={hotel} className="h-32 w-full rounded md:h-40" />}
      name={hotel.name}
      detail={rate?.label ?? "Rates on request"}
      detailTone={hotel.summary.ratesFreshness === "stale" ? "accent" : "body"}
      {...link({ pathname: "/hotels/[id]", params: { id: hotel.id } })}
      testID={`your-hotel-${hotel.id}`}
    />
  );
}

/** The hotels the client kept, on their home (AHomeSub), with when each one’s rates were checked and the way to compare. */
export function HomeSavedHotels({ saved }: { readonly saved: readonly SavedHotelView[] }) {
  const isDesk = useLayoutAt("md");
  if (saved.length === 0) return null;
  const canCompare = compareHref(saved) !== "/hotels/saved";
  return (
    <Section
      title="Saved hotels"
      trailing={
        <Link
          href={compareHref(saved)}
          variant="standalone"
          accessibilityLabel={canCompare ? "Compare these hotels" : "See all your saved hotels"}
          testID="your-hotels-link"
        >
          {canCompare ? "Compare them" : "See all"}
        </Link>
      }
      testID="your-hotels"
    >
      <Grid columns={{ base: 1, md: 3, lg: 3 }} gap={isDesk ? 5 : 4}>
        {saved.slice(0, SHOWN).map(({ id, hotel }) => (
          <SavedHotel key={id} hotel={hotel} />
        ))}
      </Grid>
    </Section>
  );
}
