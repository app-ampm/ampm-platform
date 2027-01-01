import type { ReactNode } from "react";

import { useHotelRateCards, useStaffHotel } from "@ampm/api-client";
import type { HotelStaffDetail } from "@ampm/core";
import { Button, QueryErrorState, Screen, Section, Skeleton, Stack, useLayoutAt } from "@ampm/ui";
import type { UseQueryResult } from "@tanstack/react-query";

import { FactRows } from "@/components/fact-rows";
import { PageColumns } from "@/components/page-columns";
import { useGoToSignIn } from "@/navigation/sign-in";

import { HotelRequestPanel } from "../hotel-info-requests/hotel-request-panel";
import { clientRateItems } from "./client-rates";
import { goodToKnowFacts } from "./hotel-facts.format";
import { HotelStillThere } from "./hotel-gone";
import { HotelPhotosCard } from "./hotel-photos-card";
import { HotelPictures } from "./hotel-pictures";
import { HotelRatesCard } from "./hotel-rates-card";
import { HotelRecordHeader } from "./hotel-record-header";
import { HotelRooms } from "./hotel-rooms";
import { HotelSavedByClients } from "./hotel-saved-by-clients";
import { HotelStandingCard } from "./hotel-standing-card";
import { HotelTeamPanel } from "./hotel-team-panel";
import { HotelVenues } from "./hotel-venues";
import { useClientInterestPermissions } from "./use-client-interest-permissions";
import { useHotelLinks } from "./use-hotel-links";
import { useHotelRecordPermissions } from "./use-hotel-record-permissions";

function DetailsLoading() {
  return (
    <Stack gap={6} testID="details-loading">
      <Skeleton className="h-64 w-full rounded-md" />
      <Skeleton className="h-40 w-full rounded-md" />
      <Skeleton className="h-40 w-full rounded-md" />
    </Stack>
  );
}

interface PartProps {
  readonly hotelId: string;
  readonly hotel: HotelStaffDetail;
}

/**
 * What the hotel is: its pictures, venues, rooms and small facts, and the clients who saved it. On a phone, how it
 * stands with its clients follows the pictures, before the long tables.
 */
function AboutTheHotel({ hotelId, hotel }: PartProps) {
  const cards = useHotelRateCards(hotelId);
  const clientItems = cards.data ? clientRateItems(cards.data) : undefined;
  const facts = goodToKnowFacts(hotel);
  const { canReadSavedHotels, canOpenClient } = useClientInterestPermissions();
  const isStacked = !useLayoutAt("lg");
  return (
    <>
      <HotelPictures hotel={hotel} />
      {isStacked ? <HotelStandingCard hotel={hotel} /> : null}
      <HotelVenues hotelId={hotelId} venues={hotel.venues} clientItems={clientItems} />
      <HotelRooms hotelId={hotelId} rooms={hotel.rooms} clientItems={clientItems} />
      {facts.length > 0 ? (
        <Section title="Good to know" testID="hotel-good-to-know">
          <FactRows items={facts} />
        </Section>
      ) : null}
      <HotelSavedByClients
        hotelId={hotelId}
        canRead={canReadSavedHotels}
        canOpenClient={canOpenClient}
      />
    </>
  );
}

/** The way from the hotel's own page to the photos themselves. */
function OpenPhotosButton({ hotelId }: { readonly hotelId: string }) {
  const { section } = useHotelLinks(hotelId);
  return (
    <Button
      variant="link"
      size="sm"
      {...section("media")}
      className="self-start"
      testID="hotel-open-photos"
    >
      Open the photos
    </Button>
  );
}

/**
 * How the hotel stands with AMPM: what comes next, its rates, what only the team sees, its photos and its form, each
 * for a role that may read it.
 */
function AboutTheWork({ hotelId, hotel }: PartProps) {
  const { canReadPhotos } = useHotelRecordPermissions();
  const isWide = useLayoutAt("lg");
  return (
    <>
      {isWide ? <HotelStandingCard hotel={hotel} /> : null}
      <HotelRatesCard hotelId={hotelId} />
      <HotelTeamPanel hotelId={hotelId} hotel={hotel} />
      {canReadPhotos ? (
        <HotelPhotosCard
          hotelId={hotelId}
          hotel={hotel}
          action={<OpenPhotosButton hotelId={hotelId} />}
        />
      ) : null}
      <HotelRequestPanel hotelId={hotelId} hotel={hotel} />
    </>
  );
}

function HotelDetailsBody({
  hotelId,
  hotel,
}: {
  readonly hotelId: string;
  readonly hotel: UseQueryResult<HotelStaffDetail>;
}) {
  const goToSignIn = useGoToSignIn();
  if (hotel.isPending) return <DetailsLoading />;
  if (hotel.isError) {
    return (
      <QueryErrorState
        error={hotel.error}
        onRetry={() => void hotel.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to open this hotel",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  return (
    <PageColumns
      look="close"
      main={<AboutTheHotel hotelId={hotelId} hotel={hotel.data} />}
      side={<AboutTheWork hotelId={hotelId} hotel={hotel.data} />}
      testID="details-split"
    />
  );
}

export interface HotelDetailsScreenProps {
  readonly hotelId: string;
  readonly tabBar?: ReactNode;
}

/**
 * A hotel's own page for the team (AHotelEdit, H1.1): its pictures, venues, rooms, small facts and the clients who
 * saved it, and beside them how it stands with its clients, its rates, what only the team sees, its photos with the
 * website switch and its form. Contacts are RESTRICTED-CONTACT: never sent to clients, and to staff only when
 * their grants read them (D-171). Every change is gated server-side.
 *
 *   <HotelDetailsScreen hotelId={id} tabBar={<AppTabBar />} />
 */
export function HotelDetailsScreen({ hotelId, tabBar }: HotelDetailsScreenProps) {
  const hotel = useStaffHotel(hotelId);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<HotelRecordHeader hotelId={hotelId} section="details" hotel={hotel.data} />}
    >
      <HotelStillThere hotel={hotel}>
        <HotelDetailsBody hotelId={hotelId} hotel={hotel} />
      </HotelStillThere>
    </Screen>
  );
}
