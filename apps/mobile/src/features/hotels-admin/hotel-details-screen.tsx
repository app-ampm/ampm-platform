import type { ReactNode } from "react";

import { useHotelRateCards, useStaffHotel } from "@ampm/api-client";
import type { HotelStaffDetail } from "@ampm/core";
import { Button, Columns, QueryErrorState, Screen, Skeleton, Stack } from "@ampm/ui";
import type { UseQueryResult } from "@tanstack/react-query";
import { useRouter } from "expo-router";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { useGoToSignIn } from "@/navigation/sign-in";

import { HotelRequestPanel } from "../hotel-info-requests/hotel-request-panel";
import { clientRateItems } from "./client-rates";
import { goodToKnowFacts } from "./hotel-facts.format";
import { HotelPhotosCard } from "./hotel-photos-card";
import { HotelPictures } from "./hotel-pictures";
import { HotelRatesCard } from "./hotel-rates-card";
import { HotelRecordHeader } from "./hotel-record-header";
import { HotelRooms } from "./hotel-rooms";
import { HotelSavedByClients } from "./hotel-saved-by-clients";
import { HotelTeamPanel } from "./hotel-team-panel";
import { HotelVenues } from "./hotel-venues";
import { useClientInterestPermissions } from "./use-client-interest-permissions";
import { useHotelRecordPermissions } from "./use-hotel-record-permissions";

function DetailsLoading() {
  return (
    <Stack gap={4.5} testID="details-loading">
      <Skeleton className="h-52 w-full rounded-2xl" />
      <Skeleton className="h-40 w-full rounded-2xl" />
      <Skeleton className="h-40 w-full rounded-2xl" />
    </Stack>
  );
}

interface PartProps {
  readonly hotelId: string;
  readonly hotel: HotelStaffDetail;
}

/** What the hotel is: its pictures, its venues, its rooms, and the night card of small facts. */
function AboutTheHotel({ hotelId, hotel }: PartProps) {
  const cards = useHotelRateCards(hotelId);
  const clientItems = cards.data ? clientRateItems(cards.data) : undefined;
  const facts = goodToKnowFacts(hotel);
  return (
    <>
      <HotelPictures hotel={hotel} />
      <HotelVenues
        hotelId={hotelId}
        place={hotel.destination.name}
        venues={hotel.venues}
        clientItems={clientItems}
      />
      <HotelRooms hotelId={hotelId} rooms={hotel.rooms} clientItems={clientItems} />
      {facts.length > 0 ? (
        <Panel title="Good to know" tone="night" testID="hotel-good-to-know">
          <FactRows items={facts} />
        </Panel>
      ) : null}
    </>
  );
}

/** The way from the About page's checklist to the photos themselves. */
function OpenPhotosButton({ hotelId }: { readonly hotelId: string }) {
  const router = useRouter();
  const photos = { pathname: "/hotels-admin/[hotelId]", params: { hotelId } } as const;
  return (
    <Button
      variant="secondary"
      size="sm"
      href={photos}
      onPress={() => router.replace(photos)}
      className="self-start"
      testID="hotel-open-photos"
    >
      Open the photos
    </Button>
  );
}

/**
 * How the hotel stands with AMPM: its rates, its photos, what only the team sees, its form, and the clients
 * who saved it, each for a role that may read it.
 */
function AboutTheWork({ hotelId, hotel }: PartProps) {
  const { canReadSavedHotels, canOpenClient } = useClientInterestPermissions();
  const { canReadPhotos } = useHotelRecordPermissions();
  return (
    <>
      <HotelRatesCard hotelId={hotelId} />
      {canReadPhotos ? (
        <HotelPhotosCard
          hotelId={hotelId}
          hotel={hotel}
          action={<OpenPhotosButton hotelId={hotelId} />}
        />
      ) : null}
      <HotelTeamPanel hotelId={hotelId} hotel={hotel} />
      <HotelRequestPanel hotelId={hotelId} hotel={hotel} />
      <HotelSavedByClients
        hotelId={hotelId}
        canRead={canReadSavedHotels}
        canOpenClient={canOpenClient}
      />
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
    <Columns ratios={[2, 1]} gap={4.5} align="start" testID="details-split">
      <Stack key="main" gap={4.5}>
        <AboutTheHotel hotelId={hotelId} hotel={hotel.data} />
      </Stack>
      <Stack key="side" gap={4.5}>
        <AboutTheWork hotelId={hotelId} hotel={hotel.data} />
      </Stack>
    </Columns>
  );
}

export interface HotelDetailsScreenProps {
  readonly hotelId: string;
  readonly tabBar?: ReactNode;
}

/**
 * A hotel's own page for the team (Admin-Hotel, H1.1): its pictures, venues, rooms and small facts, and
 * beside them its rates, its photos with the website switch, what only the team sees, its form and the
 * clients who saved it. Contacts are RESTRICTED-CONTACT: never sent to clients, and to staff only when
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
      <HotelDetailsBody hotelId={hotelId} hotel={hotel} />
    </Screen>
  );
}
