import type { ReactNode } from "react";

import { Card, Row, Screen, Stack } from "@ampm/ui";
import type { HotelDetailView } from "@ampm/core";

import { BackLink } from "@/components/back-link";

import { SaveHeartButton } from "./hotel-actions";
import { HotelCosts } from "./hotel-costs";
import { HotelFitNote } from "./hotel-fit-note";
import { HotelHeading } from "./hotel-heading";
import { HotelKitchen } from "./hotel-kitchen";
import { HotelMosaic } from "./hotel-mosaic";
import { hotelTabs, openSection, type HotelSection } from "./hotel-page.format";
import type { HotelPhonePageProps } from "./hotel-phone-page";
import { HotelSectionBody } from "./hotel-sections";
import { HotelSideCard } from "./hotel-side-card";
import { HotelTabs } from "./hotel-tabs";
import { HotelVenueTable } from "./hotel-venue-table";
import { HotelVerifiedLine } from "./hotel-verified-line";

function sectionBody(
  section: HotelSection,
  hotel: HotelDetailView,
  guests: number | null,
): ReactNode {
  if (section === "costs") return <HotelCosts rates={hotel.rates} />;
  if (section !== "venues") return <HotelSectionBody hotel={hotel} section={section} />;
  return (
    <Stack gap={8}>
      <HotelVenueTable venues={hotel.venues} guests={guests} />
      <HotelKitchen hotel={hotel} />
    </Stack>
  );
}

/**
 * The hotel at a desk (Portal-Hotel): its pictures across the page, then everything about it on a paper
 * card, beside a cream card with what it costs and the page's one main action.
 */
export function HotelDeskPage(props: HotelPhonePageProps) {
  const { hotel, permissions, guests, dates, banner, upLink, picked, onPick } = props;
  const tabs = hotelTabs(hotel, "desk");
  const current = openSection(tabs, picked);
  const canHeart = permissions.canSave && permissions.canRequest;
  return (
    <Screen width="split" testID="hotel">
      {banner}
      <BackLink {...upLink} />
      <HotelMosaic hotel={hotel} onShowAll={onPick} />
      <Row gap={6} align="start" className="xl:gap-7">
        <Card
          tone="paper"
          className="min-w-0 flex-1 gap-5.5 rounded-3xl lg:p-8"
          testID="hotel-detail-main"
        >
          <HotelHeading
            hotel={hotel}
            trailing={canHeart ? <SaveHeartButton hotel={hotel} size="lg" /> : undefined}
          />
          <HotelFitNote hotel={hotel} guests={guests} />
          <HotelTabs tabs={tabs} current={current} onPick={onPick} />
          {sectionBody(current, hotel, guests)}
          <HotelVerifiedLine hotel={hotel} />
        </Card>
        <HotelSideCard hotel={hotel} permissions={permissions} dates={dates} />
      </Row>
    </Screen>
  );
}
