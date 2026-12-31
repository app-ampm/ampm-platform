import type { Href } from "expo-router";
import { View } from "react-native";

import { Card, Grid, ListItem, Stack, StatusChip, Text } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { HotelPhoto } from "../hotels/hotel-photo";
import { latestByHotel } from "./saved-status.format";
import { useYourHotels, type YourHotel } from "./use-your-hotels";

const SHOWN = 6;

/** A hotel the client asked about opens the enquiry; one they only kept opens the shortlist. */
function hrefOf(enquiryId: string | undefined): Href {
  return enquiryId ? `/portal/requests/${enquiryId}` : "/hotels/saved";
}

interface RowProps extends YourHotel {
  readonly href: Href;
}

function PhoneRow({ entry, status, href, isFirst }: RowProps & { readonly isFirst: boolean }) {
  const link = usePageLink();
  return (
    <ListItem
      tone="plain"
      title={entry.hotel.name}
      subtitle={status.line}
      trailing={<StatusChip label="Read" icon={null} />}
      {...link(href)}
      className={isFirst ? "border-t-0" : ""}
      testID={`still-yours-${entry.hotel.id}`}
    />
  );
}

function DeskCard({ entry, status, href }: RowProps) {
  const link = usePageLink();
  return (
    <ListItem
      tone="night"
      title={entry.hotel.name}
      subtitle={status.line}
      leading={<HotelPhoto hotel={entry.hotel} className="h-20 w-24 rounded" isSmall />}
      showChevron
      {...link(href)}
      className="rounded-2xl p-3.5 pr-5"
      testID={`still-yours-${entry.hotel.id}`}
    />
  );
}

/** What stays the client's to read after their plan ends: the hotels they kept and asked about. */
export function StillYours({ canAsk }: { readonly canAsk: boolean }) {
  const { isWide } = useWindowClass();
  const yours = useYourHotels(canAsk);
  const enquiries = latestByHotel(yours.enquiries);
  const rows = yours.hotels
    .slice(0, SHOWN)
    .map((hotel) => ({ ...hotel, href: hrefOf(enquiries.get(hotel.entry.hotel.id)?.id) }));
  if (rows.length === 0) return null;
  if (!isWide) {
    return (
      <Card tone="paper" padding="none" className="px-4 py-1" testID="still-yours">
        {rows.map((row, index) => (
          <PhoneRow key={row.entry.id} {...row} isFirst={index === 0} />
        ))}
      </Card>
    );
  }
  return (
    <Stack gap={4.5} testID="still-yours">
      <Text variant="heading" className="text-3xl">
        Still yours to read
      </Text>
      <Grid columns={{ base: 1, md: 2, lg: 3 }} gap={4.5}>
        {rows.map((row) => (
          <View key={row.entry.id}>
            <DeskCard {...row} />
          </View>
        ))}
      </Grid>
    </Stack>
  );
}
