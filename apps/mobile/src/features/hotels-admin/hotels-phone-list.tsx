import { View } from "react-native";

import { useStaffAccess } from "@ampm/api-client";
import type { VerificationQueueItem } from "@ampm/core";
import { Button, Card, Icon, Text, type PageLink } from "@ampm/ui";

import { ListPart } from "@/components/list-part";
import { RowList } from "@/components/row-list";
import { usePageLink } from "@/navigation/use-page-link";

import { HotelPhoneRow } from "./hotel-phone-row";
import { hotelRowSummary } from "./hotels-admin.format";
import { hotelStanding, hotelUnderName, oldRatesWords } from "./hotels-list.format";
import type { HotelRow, HotelsTableProps } from "./hotels-table";

/** The website shows this hotel. */
function OnWebsite() {
  return (
    <View className="shrink-0 items-center gap-0.5">
      <Icon name="globe" size="sm" tone="highlight" />
      <Text className="text-sm">Website</Text>
    </View>
  );
}

export interface HotelsCheckFirstProps {
  /** The hotels whose rates are the oldest. */
  readonly oldest: readonly VerificationQueueItem[];
  readonly linkTo: (hotelId: string) => PageLink;
}

/**
 * The hotels whose rates are the oldest, over a phone's list, with the way to the page that records a check for whoever
 * may.
 *
 *   <HotelsCheckFirst oldest={oldestRates(queue.items)} linkTo={pages.linkTo} />
 */
export function HotelsCheckFirst({ oldest, linkTo }: HotelsCheckFirstProps) {
  const link = usePageLink();
  const canCheck = useStaffAccess().can("hotels.verifications.create");
  return (
    <ListPart title="Check these first" testID="hotels-old-rates">
      <Card tone="paper" padding="none" className="px-3.5">
        <RowList>
          {oldest.map((item, index) => (
            <HotelPhoneRow
              key={item.id}
              hotelId={item.hotelId}
              place={item.destinationName}
              name={item.hotelName}
              detail={item.destinationName}
              standing={oldRatesWords(item)}
              isAlert
              press={linkTo(item.hotelId)}
              label={`${item.hotelName}, ${item.destinationName}. ${oldRatesWords(item)}`}
              isFirst={index === 0}
              testID={`hotel-old-${item.hotelId}`}
            />
          ))}
        </RowList>
        {canCheck ? (
          <Button
            variant="ink"
            fullWidth
            {...link("/hotels-admin/verifications")}
            className="mb-3.5 mt-1"
            testID="hotels-old-rates-open"
          >
            Check their rates
          </Button>
        ) : null}
      </Card>
    </ListPart>
  );
}

function rowOf({ hotel, place }: HotelRow, link: PageLink, isFirst: boolean) {
  return (
    <HotelPhoneRow
      key={hotel.id}
      hotelId={hotel.id}
      place={place}
      name={hotel.name}
      detail={hotelUnderName(hotel, place)}
      standing={hotelStanding(hotel, new Date())}
      trailing={hotel.publicShowcase ? <OnWebsite /> : undefined}
      press={link}
      label={`${hotelRowSummary(hotel)}${hotel.publicShowcase ? ", on the website" : ""}`}
      isFirst={isFirst}
      testID={`hotel-row-${hotel.id}`}
    />
  );
}

export interface HotelsPhoneListProps extends HotelsTableProps {
  /** Its heading, where another part is over it. */
  readonly title?: string | undefined;
}

/**
 * The hotels on a phone, in the team's new look, by name: where each is with its rooms, when it was last checked, and a
 * globe for those the website shows.
 *
 *   <HotelsPhoneList rows={rows} linkTo={linkTo} title="All hotels" />
 */
export function HotelsPhoneList({ rows, linkTo, title }: HotelsPhoneListProps) {
  const list = (
    <View testID="hotels-rows">
      <RowList>{rows.map((row, index) => rowOf(row, linkTo(row.hotel), index === 0))}</RowList>
    </View>
  );
  return title ? <ListPart title={title}>{list}</ListPart> : list;
}
