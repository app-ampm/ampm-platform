import type { ReactNode } from "react";
import { View } from "react-native";

import { useDestination } from "@ampm/api-client";
import {
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  type QueryErrorMeaning,
} from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { DestinationPage } from "./destination-page";
import { DISCOVERY_SIGN_IN } from "./hotels.format";
import { useNoHotels } from "./use-no-hotels";

export interface DestinationScreenProps {
  readonly destinationId: string;
  /** The place's name while it loads, passed from the card that opened it; a deep link may omit it. */
  readonly destinationName?: string | undefined;
}

const ALL_PLACES = "/hotels/destinations";

const PLACE_NOT_FOUND: QueryErrorMeaning = {
  title: "This place isn’t here",
  description: "The link may be old, or AMPM doesn’t work there any more.",
};

/** The page around everything but the place itself: loading, refused, offline. */
function DestinationFrame({ title, children }: { title: string; children: ReactNode }) {
  const back = useBackTo(ALL_PLACES);
  return (
    <Screen
      width="wide"
      header={
        <Stack gap={1}>
          <BackLink label="All places" onPress={back} />
          <ScreenHeader size="hero" title={title} />
        </Stack>
      }
    >
      {children}
    </Screen>
  );
}

function DestinationLoading() {
  return (
    <View className="gap-8" testID="destination-loading">
      <Skeleton className="h-64 w-full lg:h-112" />
      <Skeleton className="h-52 w-full" />
    </View>
  );
}

/**
 * One place (CP-03, ADest): its picture, what it is like, its first hotels, when to go and how to get there. What AMPM
 * has not written yet says so.
 *
 *   <DestinationScreen destinationId={id} destinationName="Udaipur" />
 */
export function DestinationScreen({ destinationId, destinationName }: DestinationScreenProps) {
  const back = useBackTo(ALL_PLACES);
  const goToSignIn = useGoToSignIn();
  const notFound = useNoHotels(PLACE_NOT_FOUND);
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
          notFound={notFound}
        />
      </DestinationFrame>
    );
  return <DestinationPage place={place.data} onBack={back} />;
}
