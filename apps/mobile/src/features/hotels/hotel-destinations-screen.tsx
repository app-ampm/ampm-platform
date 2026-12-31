import { useState, type ReactNode } from "react";

import { useDestinations } from "@ampm/api-client";
import type { DestinationBrowseItem } from "@ampm/core";
import {
  EmptyState,
  Grid,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  type PageLink,
} from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";
import { useIsChatClient } from "@/navigation/client-chat";
import { DiscoveryTabs } from "@/navigation/discovery-tabs";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

import { AskAmpmButton } from "../chat/ask-ampm-button";
import { DestinationRegions } from "./destination-regions";
import { DestinationTile } from "./destination-tile";
import { DISCOVERY_SIGN_IN } from "./hotels.format";
import { placeRegion, placeRegions, placesLine } from "./places.format";
import { usePlanNeeded } from "./use-plan-needed";

export interface HotelDestinationsScreenProps {
  /** The app's tab bar; the route supplies it and the screen only gives it room. */
  readonly tabBar?: ReactNode;
}

const TILE_COLUMNS = { base: 1, md: 2, lg: 3 } as const;

/** A place that is not here yet: the client says where, and AMPM says which hotels there suit a wedding. */
function SomewhereElse() {
  if (!useIsChatClient()) return null;
  return (
    <NotePanel
      icon="map-pin"
      title="Thinking of somewhere else?"
      text="Tell us where. We’ll say which hotels there suit a wedding."
    >
      <AskAmpmButton about={{}} label="Ask about another place" className="self-start" />
    </NotePanel>
  );
}

/**
 * The places page (CP-02, ADests): every place the account can open hotels in, each with its
 * picture and its number of hotels, by region once there are two.
 */
export function HotelDestinationsScreen({ tabBar }: HotelDestinationsScreenProps) {
  const link = usePageLink();
  const places = useDestinations().data?.items;
  return (
    <Screen
      tabBar={tabBar}
      width="wide"
      header={
        <Stack gap={5}>
          <DiscoveryTabs current="places" />
          <ScreenHeader size="hero" title="Where in India?" subtitle={placesLine(places)} />
        </Stack>
      }
    >
      <DestinationList
        linkTo={(item) =>
          link({
            pathname: "/hotels/destinations/[id]",
            params: { id: item.id, name: item.name },
          })
        }
      />
      <SomewhereElse />
    </Screen>
  );
}

function DestinationList({ linkTo }: Pick<DestinationCardsProps, "linkTo">) {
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
  return <DestinationCards items={items} linkTo={linkTo} />;
}

interface DestinationCardsProps {
  readonly items: readonly DestinationBrowseItem[];
  readonly linkTo: (item: DestinationBrowseItem) => PageLink;
}

/** The places as cards, narrowed to a region where the client picks one. */
function DestinationCards({ items, linkTo }: DestinationCardsProps) {
  const [region, setRegion] = useState<string | null>(null);
  const shown = region === null ? items : items.filter((item) => placeRegion(item) === region);
  return (
    <Stack gap={8}>
      <DestinationRegions
        total={items.length}
        regions={placeRegions(items)}
        selected={region}
        onSelect={setRegion}
      />
      <Grid columns={TILE_COLUMNS} gap={9} testID="destination-tiles">
        {shown.map((item) => (
          <DestinationTile key={item.id} item={item} {...linkTo(item)} />
        ))}
      </Grid>
    </Stack>
  );
}

const LOADING_TILES = ["first", "second", "third", "fourth"] as const;

/** Four cards the size of what arrives. */
function DestinationsLoading() {
  return (
    <Grid columns={TILE_COLUMNS} gap={9} testID="destinations-loading">
      {LOADING_TILES.map((key) => (
        <Skeleton key={key} className="h-64 w-full lg:h-80" />
      ))}
    </Grid>
  );
}
