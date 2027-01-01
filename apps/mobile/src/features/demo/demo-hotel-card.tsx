import type { HotelView } from "@ampm/core";
import { formatMoney } from "@ampm/ui";

import { PhotoTile } from "@/components/photo-tile";
import { usePageLink } from "@/navigation/use-page-link";

import { HotelPhoto } from "../hotels/hotel-photo";
import { priceRangeAmounts, priceRangeUnit } from "../hotels/hotels.format";

/** "About ₹18,000–24,000 a night", or that there is no price to show yet. */
function guidePrice({ summary: { priceRange } }: HotelView): string {
  if (!priceRange) return "Rates on request";
  const { amount, amountMax } = priceRangeAmounts(priceRange);
  return `About ${formatMoney(amount, amountMax).text} ${priceRangeUnit(priceRange.unit)}`;
}

/** One of the demo's real hotels (ADemo): its picture, where it is and what a night costs there, opening its page. */
export function DemoHotelCard({ hotel }: { readonly hotel: HotelView }) {
  const link = usePageLink();
  return (
    <PhotoTile
      picture={<HotelPhoto hotel={hotel} className="h-48 w-full rounded-md md:h-64" />}
      name={hotel.name}
      end={hotel.destination.name}
      detail={guidePrice(hotel)}
      {...link({ pathname: "/hotels/[id]", params: { id: hotel.id } })}
      testID={`demo-hotel-${hotel.id}`}
    />
  );
}
