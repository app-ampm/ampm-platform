import type { Href } from "expo-router";

import { capitalised, countWord } from "@ampm/core";
import { ListItem, Section, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { usePageLink } from "@/navigation/use-page-link";

import { latestByHotel } from "./saved-status.format";
import { useYourHotels, type YourHotel } from "./use-your-hotels";

const SHOWN = 6;

interface HotelRowProps extends YourHotel {
  readonly href: Href;
}

function HotelRow({ entry: { hotel }, href }: HotelRowProps) {
  const link = usePageLink();
  return (
    <ListItem
      tone="plain"
      title={hotel.name}
      subtitle={hotel.destination.name}
      trailing={
        <Text tone="primary" className="text-sm">
          Saved
        </Text>
      }
      showChevron
      {...link(href)}
      testID={`still-yours-${hotel.id}`}
    />
  );
}

/** "Two enquiries", there to read. */
function EnquiriesRow({ count }: { readonly count: number }) {
  const link = usePageLink();
  return (
    <ListItem
      tone="plain"
      title={count === 1 ? "One enquiry" : `${capitalised(countWord(count))} enquiries`}
      subtitle="You can read them, but not send new ones"
      showChevron
      {...link("/portal/requests")}
      testID="still-yours-enquiries"
    />
  );
}

/**
 * What stays the client's to read after their plan ends (AEnded): the hotels they kept, each opening what was asked of
 * it, and their enquiries.
 */
export function StillYours({ canAsk }: { readonly canAsk: boolean }) {
  const yours = useYourHotels(canAsk);
  const enquiries = latestByHotel(yours.enquiries);
  if (yours.hotels.length === 0 && yours.enquiries.length === 0) return null;
  /** A hotel the client asked about opens the enquiry; one they only kept opens the shortlist. */
  const hrefOf = (hotelId: string): Href => {
    const enquiry = enquiries.get(hotelId);
    return enquiry ? `/portal/requests/${enquiry.id}` : "/hotels/saved";
  };
  return (
    <Section title="Still yours" testID="still-yours">
      <RowList>
        {yours.hotels.slice(0, SHOWN).map((hotel) => (
          <HotelRow key={hotel.entry.id} {...hotel} href={hrefOf(hotel.entry.hotel.id)} />
        ))}
        {yours.enquiries.length > 0 ? <EnquiriesRow count={yours.enquiries.length} /> : null}
      </RowList>
    </Section>
  );
}
