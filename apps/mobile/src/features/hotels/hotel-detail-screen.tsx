import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";

import { useHotel } from "@ampm/api-client";
import { formatShortDayRange, type HotelDetailView } from "@ampm/core";
import { QueryErrorState, Screen, ScreenHeader, useLayoutAt } from "@ampm/ui";

import { BackLink, type BackLinkProps } from "@/components/back-link";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useAreaNavigation } from "@/navigation/use-area-navigation";

import { useHotelPagePermissions, type HotelPagePermissions } from "./hotel-actions";
import { HotelDeskPage } from "./hotel-desk-page";
import { HotelLoading } from "./hotel-loading";
import type { HotelSection } from "./hotel-page.format";
import { HotelPhonePage } from "./hotel-phone-page";
import { hotelCountLabel } from "./hotels.format";
import { useWeddingFacts } from "./use-wedding-facts";

const NOT_FOUND = {
  title: "Hotel not found",
  description: "This hotel is not available to you.",
};

export interface HotelPageProps {
  readonly hotel: HotelDetailView;
  /** What the account may do here; staff previewing the page (D-236) pass none. */
  readonly permissions: HotelPagePermissions;
  /** How many are coming and when, as the client told AMPM; null while they have not. */
  readonly guests: number | null;
  readonly dates: string | null;
  /** The round arrow over a phone's picture: where the client came from. */
  readonly onBack: () => void;
  /** The link over the page at a desk, which says where it goes. */
  readonly upLink: Pick<BackLinkProps, "label" | "onPress">;
  /** A notice on the page: the staff preview's "as a client sees it". */
  readonly banner?: ReactNode;
}

/**
 * The loaded hotel, on a phone and a tablet or at a desk. The two are different trees, so the picked tab
 * lives here, above the switch: a tablet turning or a window resizing across 1024 keeps it.
 */
export function HotelPage(props: HotelPageProps) {
  const [picked, setPicked] = useState<HotelSection | undefined>(undefined);
  const isDesk = useLayoutAt("lg");
  const Page = isDesk ? HotelDeskPage : HotelPhonePage;
  return <Page {...props} picked={picked} onPick={setPicked} />;
}

/** The dates as a button says them: "12–14 Feb", without the year while they are less than one away. */
function useShortDates(wedding: ReturnType<typeof useWeddingFacts>["wedding"]): string | null {
  const from = wedding?.tentativeDateFrom;
  return from ? formatShortDayRange(from, wedding.tentativeDateTo ?? from, new Date()) : null;
}

/** The hotel with what AMPM knows about this wedding, and the way up to the other hotels in its place. */
function ClientHotel({
  hotel,
  onBack,
}: {
  readonly hotel: HotelDetailView;
  readonly onBack: () => void;
}) {
  const { open } = useAreaNavigation();
  const permissions = useHotelPagePermissions();
  const { places, wedding, guests } = useWeddingFacts(permissions.canRequest);
  const { id, name } = hotel.destination;
  const inPlace = places.find((place) => place.id === id)?.hotelCount;
  const upLink = {
    label: inPlace ? `${hotelCountLabel(inPlace, false)} in ${name}` : `Hotels in ${name}`,
    onPress: () => open({ pathname: "/hotels", params: { destinationId: id } }),
  };
  return (
    <HotelPage
      hotel={hotel}
      permissions={permissions}
      guests={guests}
      dates={useShortDates(wedding)}
      onBack={onBack}
      upLink={upLink}
    />
  );
}

/**
 * A single hotel the client unlocked (Module C; App-Hotel, Portal-Hotel). Loading keeps the page's shape;
 * failures keep the way back.
 */
export function HotelDetailScreen({ hotelId }: { readonly hotelId: string }) {
  const router = useRouter();
  const goToSignIn = useGoToSignIn();
  const hotel = useHotel(hotelId);
  const isDesk = useLayoutAt("lg");
  const onBack = () => router.back();
  if (hotel.isSuccess) return <ClientHotel hotel={hotel.data} onBack={onBack} />;
  if (!hotel.isError) return <HotelLoading onBack={onBack} />;
  return (
    <Screen
      width={isDesk ? "split" : "content"}
      header={
        isDesk ? (
          <BackLink label="Back" onPress={onBack} />
        ) : (
          <ScreenHeader title="Hotel" onBack={onBack} />
        )
      }
    >
      <QueryErrorState
        error={hotel.error}
        onRetry={() => void hotel.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to view this hotel" }}
        notFound={NOT_FOUND}
      />
    </Screen>
  );
}
