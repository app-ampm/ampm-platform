import type { ReactNode } from "react";
import { View } from "react-native";

import { Button, Row, Stack, Text, uiCopy } from "@ampm/ui";

import { PicturePage } from "@/components/picture-page";
import { AskAmpmButton } from "@/features/chat/ask-ampm-button";

import { SaveHeartButton } from "./hotel-actions";
import { HotelCosts } from "./hotel-costs";
import type { HotelPageProps } from "./hotel-detail-screen";
import { HotelFitNote } from "./hotel-fit-note";
import { HotelFooter } from "./hotel-footer";
import { HotelHeading } from "./hotel-heading";
import { HotelKitchen } from "./hotel-kitchen";
import { hotelTabs, openSection, picturesLabel, type HotelSection } from "./hotel-page.format";
import { HotelPicture } from "./hotel-picture";
import { HotelPriceNote } from "./hotel-price-note";
import { HotelSectionBody } from "./hotel-sections";
import { HotelTabs } from "./hotel-tabs";
import { HotelVenueBars } from "./hotel-venue-bars";
import { HotelVerifiedLine } from "./hotel-verified-line";

export interface HotelPhonePageProps extends HotelPageProps {
  /** The client's pick, held above the phone and desk pages so it survives a switch between them. */
  readonly picked: HotelSection | undefined;
  readonly onPick: (section: HotelSection) => void;
}

/** Over the picture: back, the chat and the heart at the top, the photo count at its foot. */
function PictureControls({ hotel, permissions, onBack, onPick }: HotelPhonePageProps) {
  const count = picturesLabel(hotel, "phone");
  const opens = hotel.gallery.some((item) => item.kind === "image") ? "photos" : "videos";
  // With no enquiry to make, the save is the page's main action and stands in the bar instead.
  const canHeart = permissions.canSave && permissions.canRequest;
  return (
    <View className="h-full justify-between pb-13">
      <Row gap={2.5} justify="between">
        <Button
          variant="paper"
          size="sm"
          icon="arrow-left"
          accessibilityLabel={uiCopy.screenHeader.back}
          onPress={onBack}
        />
        <Row gap={2.5}>
          <AskAmpmButton about={{ hotelId: hotel.id }} compact />
          {canHeart ? <SaveHeartButton hotel={hotel} /> : null}
        </Row>
      </Row>
      {count ? (
        <Button variant="night" size="sm" icon="images" onPress={() => onPick(opens)}>
          {count}
        </Button>
      ) : null}
    </View>
  );
}

/** What the page opens on: the costs, and under them how the venues fit and what the kitchen cooks. */
function AtAGlance({ hotel, guests }: Pick<HotelPageProps, "hotel" | "guests">) {
  return (
    <Stack gap={5}>
      <HotelCosts rates={hotel.rates} />
      <HotelPriceNote rates={hotel.rates} />
      {hotel.venues.length > 0 ? (
        <Stack gap={1}>
          <Text variant="heading" accessibilityRole="header" className="text-2xl">
            Venues
          </Text>
          <HotelVenueBars venues={hotel.venues} guests={guests} />
        </Stack>
      ) : null}
      <HotelKitchen hotel={hotel} />
    </Stack>
  );
}

function sectionBody(section: HotelSection, page: HotelPageProps): ReactNode {
  const { hotel, guests } = page;
  if (section === "costs") return <AtAGlance hotel={hotel} guests={guests} />;
  if (section === "venues")
    return <HotelVenueBars venues={hotel.venues} guests={guests} detailed />;
  return <HotelSectionBody hotel={hotel} section={section} />;
}

/**
 * The hotel on a phone and a tablet (App-Hotel): its picture under the status bar, everything about it on
 * the paper sheet below, and the price beside the one main action in a cream bar that stays in reach.
 */
export function HotelPhonePage(props: HotelPhonePageProps) {
  const { hotel, permissions, guests, banner, picked, onPick } = props;
  const tabs = hotelTabs(hotel, "phone");
  const current = openSection(tabs, picked);
  return (
    <PicturePage
      sheet="paper"
      height="lg"
      picture={<HotelPicture hotel={hotel} className="absolute inset-0" />}
      controls={<PictureControls {...props} />}
      footer={<HotelFooter hotel={hotel} permissions={permissions} />}
      testID="hotel"
    >
      {banner}
      <HotelHeading hotel={hotel} />
      <HotelFitNote hotel={hotel} guests={guests} />
      <HotelTabs tabs={tabs} current={current} onPick={onPick} />
      {sectionBody(current, props)}
      <HotelVerifiedLine hotel={hotel} />
    </PicturePage>
  );
}
