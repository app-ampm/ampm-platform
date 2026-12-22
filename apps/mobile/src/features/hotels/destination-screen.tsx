import type { ReactNode } from "react";
import { View } from "react-native";

import { useDestination } from "@ampm/api-client";
import type { DestinationDetailView } from "@ampm/core";
import { QueryErrorState, Screen, ScreenHeader, Skeleton, Stack, type PageLink } from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { DestinationDesk } from "./destination-desk";
import { DestinationPhone } from "./destination-phone";
import { DISCOVERY_SIGN_IN } from "./hotels.format";
import { usePlanNeeded } from "./use-plan-needed";

export interface DestinationScreenProps {
  readonly destinationId: string;
  /** The place's name while it loads, passed from the card that opened it; a deep link may omit it. */
  readonly destinationName?: string | undefined;
}

const ALL_PLACES = "/hotels/destinations";

/** The page around everything but the place itself: loading, refused, offline. */
function DestinationFrame({ title, children }: { title: string; children: ReactNode }) {
  const back = useBackTo(ALL_PLACES);
  const { isWide } = useWindowClass();
  return (
    <Screen
      width="split"
      header={
        <Stack gap={5}>
          {isWide ? <BackLink label="All places" onPress={back} /> : null}
          <ScreenHeader size="display" title={title} onBack={isWide ? undefined : back} />
        </Stack>
      }
    >
      {children}
    </Screen>
  );
}

function DestinationLoading() {
  return (
    <View className="gap-5" testID="destination-loading">
      <Skeleton className="h-80 w-full rounded-3xl" />
      <Skeleton className="h-32 w-full rounded-3xl" />
    </View>
  );
}

/** What the place's page needs: who it is about, and where its buttons go. */
export interface DestinationPageProps {
  readonly place: DestinationDetailView;
  readonly onBack: () => void;
  /** The search, on this place. */
  readonly hotels: PageLink;
}

/**
 * One place (CP-03, App-Place and Portal-Place): its picture, what it is like, when to go, how to get
 * there, and the way to its hotels, which the search shows. What AMPM has not written yet says so.
 *
 *   <DestinationScreen destinationId={id} destinationName="Udaipur" />
 */
export function DestinationScreen({ destinationId, destinationName }: DestinationScreenProps) {
  const link = usePageLink();
  const back = useBackTo(ALL_PLACES);
  const goToSignIn = useGoToSignIn();
  const planNeeded = usePlanNeeded();
  const { isWide } = useWindowClass();
  const place = useDestination(destinationId);
  if (place.isPending)
    return (
      <DestinationFrame title={destinationName ?? "Opening the place"}>
        <DestinationLoading />
      </DestinationFrame>
    );
  if (place.isError)
    return (
      <DestinationFrame title={destinationName ?? "Place"}>
        <QueryErrorState
          error={place.error}
          onRetry={() => void place.refetch()}
          onSignIn={goToSignIn}
          signIn={DISCOVERY_SIGN_IN}
          notFound={planNeeded}
        />
      </DestinationFrame>
    );
  const Page = isWide ? DestinationDesk : DestinationPhone;
  return (
    <Page
      place={place.data}
      onBack={back}
      hotels={link({ pathname: "/hotels", params: { destinationId } })}
    />
  );
}
