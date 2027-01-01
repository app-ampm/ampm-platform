import { useHotel, useMe } from "@ampm/api-client";
import { formatDayRange, formatShortDayRange, type HotelDetailView } from "@ampm/core";
import {
  QueryErrorState,
  Screen,
  ScreenHeader,
  useLayoutAt,
  type QueryErrorMeaning,
} from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useAreaNavigation } from "@/navigation/use-area-navigation";
import { useBackTo } from "@/navigation/use-back-to";

import { latestByHotel, savedStatus } from "../portal/saved-status.format";
import { useHotelPagePermissions } from "./hotel-actions";
import { DEMO_DATES, datesAsked } from "./hotel-answers.format";
import { HotelLoading } from "./hotel-loading";
import { HotelPage, type HotelDates } from "./hotel-page";
import { hotelCountLabel } from "./hotels.format";
import { usePlanNeeded } from "./use-plan-needed";
import { useWeddingFacts, type WeddingFacts } from "./use-wedding-facts";

const NOT_FOUND = {
  title: "Hotel not found",
  description: "This hotel is not available to you.",
};

/** A hotel that was open to them and isn't any more, or not yet: the server answers 404 then too. */
const PLAN_CLOSED = {
  title: "Your plan doesn’t open this hotel now",
  description:
    "With a plan you see every hotel’s page and its rates. What you saved stays on your list.",
};

/** Why there is no hotel here: the plan that opens hotels, for a client without one, else that there is none. */
function useNoHotel(): QueryErrorMeaning {
  const planNeeded = usePlanNeeded(PLAN_CLOSED);
  const me = useMe().data;
  const isWithoutPlan =
    me?.principal.type === "client" && !me.entitlements.modules.includes("hotel_discovery");
  return isWithoutPlan ? planNeeded : NOT_FOUND;
}

/** The dates as a sentence and as a button say them; the button leaves out the year while they are near. */
function weddingHotelDates(wedding: WeddingFacts["wedding"]): HotelDates | null {
  const from = wedding?.tentativeDateFrom;
  if (!from) return null;
  const to = wedding.tentativeDateTo ?? from;
  return { long: formatDayRange(from, to), short: formatShortDayRange(from, to, new Date()) };
}

/** The hotel with what AMPM knows about this wedding, and the way up to the other hotels in its place. */
function ClientHotel({
  hotel,
  onBack,
}: {
  readonly hotel: HotelDetailView;
  readonly onBack: () => void;
}) {
  const { link } = useAreaNavigation();
  const permissions = useHotelPagePermissions();
  const { places, wedding, guests, enquiries } = useWeddingFacts(permissions.canRequest);
  const dates = weddingHotelDates(wedding);
  const enquiry = latestByHotel(enquiries).get(hotel.id);
  const { id, name } = hotel.destination;
  const inPlace = places.find((place) => place.id === id)?.hotelCount;
  const upLink = {
    label: inPlace ? `${hotelCountLabel(inPlace, false)} in ${name}` : `Hotels in ${name}`,
    ...link({ pathname: "/hotels", params: { destinationId: id } }),
  };
  return (
    <HotelPage
      hotel={hotel}
      permissions={permissions}
      guests={guests}
      dates={dates}
      asked={
        permissions.isDemo
          ? DEMO_DATES
          : permissions.canRequest
            ? datesAsked(dates?.long ?? null, enquiry, savedStatus(enquiry, new Date()).line)
            : null
      }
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
  const goToSignIn = useGoToSignIn();
  const hotel = useHotel(hotelId);
  const isDesk = useLayoutAt("lg");
  const onBack = useBackTo("/hotels");
  const noHotel = useNoHotel();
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
        notFound={noHotel}
      />
    </Screen>
  );
}
