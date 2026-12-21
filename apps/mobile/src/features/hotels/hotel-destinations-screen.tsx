import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";

import { useDestinations } from "@ampm/api-client";
import type { DestinationBrowseItem } from "@ampm/core";
import { EmptyState, Grid, QueryErrorState, Screen, ScreenHeader, Skeleton, Stack } from "@ampm/ui";

import { DiscoveryTabs } from "@/navigation/discovery-tabs";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useWindowClass } from "@/navigation/use-window-class";

import { DestinationRegions } from "./destination-regions";
import { DestinationTile } from "./destination-tile";
import { DISCOVERY_SIGN_IN } from "./hotels.format";
import { placeRegion, placeRegions, placesTitle } from "./places.format";
import { usePlanNeeded } from "./use-plan-needed";

export interface HotelDestinationsScreenProps {
  /** The app's tab bar; the route supplies it and the screen only gives it room. */
  readonly tabBar?: ReactNode;
}

/** One column on a phone, four at a desk: as many as keep a card near its board's 325. */
const TILE_COLUMNS = { base: 1, md: 2, lg: 4 } as const;

/**
 * The places page (CP-02, Portal-Places): every place the account can open hotels in, each with its
 * picture and its number of hotels, by region once there are two.
 */
export function HotelDestinationsScreen({ tabBar }: HotelDestinationsScreenProps) {
  const router = useRouter();
  const { isWide } = useWindowClass();
  const places = useDestinations().data?.items.length;
  return (
    <Screen
      tabBar={tabBar}
      width="split"
      header={
        <Stack gap={5}>
          <DiscoveryTabs current="places" />
          <ScreenHeader
            size="display"
            title={placesTitle(places)}
            subtitle="Tap one to see its hotels, when to go and how to get there."
            onBack={isWide ? undefined : () => router.back()}
          />
        </Stack>
      }
    >
      <DestinationList
        onOpen={(item) =>
          router.push({
            pathname: "/hotels/destinations/[id]",
            params: { id: item.id, name: item.name },
          })
        }
      />
    </Screen>
  );
}

function DestinationList({ onOpen }: { readonly onOpen: (item: DestinationBrowseItem) => void }) {
  const destinations = useDestinations();
  const goToSignIn = useGoToSignIn();
  const planNeeded = usePlanNeeded();
  if (destinations.isPending) return <DestinationsLoading />;
  if (destinations.isError)
    return (
      <QueryErrorState
        error={destinations.error}
        onRetry={() => void destinations.refetch()}
        onSignIn={goToSignIn}
        signIn={DISCOVERY_SIGN_IN}
        notFound={planNeeded}
      />
    );
  const { items } = destinations.data;
  if (items.length === 0)
    return (
      <EmptyState
        title="No places yet"
        description="A place shows here once it has a hotel you can open."
        announce
      />
    );
  return <DestinationCards items={items} onOpen={onOpen} />;
}

interface DestinationCardsProps {
  readonly items: readonly DestinationBrowseItem[];
  readonly onOpen: (item: DestinationBrowseItem) => void;
}

/** The places as cards, narrowed to a region where the client picks one. */
function DestinationCards({ items, onOpen }: DestinationCardsProps) {
  const [region, setRegion] = useState<string | null>(null);
  const shown = region === null ? items : items.filter((item) => placeRegion(item) === region);
  return (
    <Stack gap={5}>
      <DestinationRegions
        total={items.length}
        regions={placeRegions(items)}
        selected={region}
        onSelect={setRegion}
      />
      <Grid columns={TILE_COLUMNS} testID="destination-tiles">
        {shown.map((item) => (
          <DestinationTile key={item.id} item={item} onPress={() => onOpen(item)} />
        ))}
      </Grid>
    </Stack>
  );
}

const LOADING_TILES = ["first", "second", "third", "fourth"] as const;

/** Four cards the size of what arrives. */
function DestinationsLoading() {
  return (
    <Grid columns={TILE_COLUMNS} testID="destinations-loading">
      {LOADING_TILES.map((key) => (
        <Skeleton key={key} className="h-64 w-full rounded-3xl md:h-80" />
      ))}
    </Grid>
  );
}
