import { use, useState, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { useStaffDestinations } from "@ampm/api-client";
import type { DestinationListItemView } from "@ampm/core";
import {
  Button,
  EmptyState,
  Grid,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  useLayoutAt,
} from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import { SearchField } from "@/components/search-field";
import { TeamListHeader } from "@/components/team-list-header";
import { useGoToSignIn } from "@/navigation/sign-in";
import { TeamLookContext, useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { DestinationCard } from "./destination-card";
import { DestinationEditSheet } from "./destination-edit-sheet";
import { destinationsTitle, onWebsiteNote, searchDestinations } from "./destinations.format";
import { useDestinationPermissions } from "./use-destination-permissions";

type Row = DestinationListItemView;
/** The sheet's state: shut, adding a destination (null), or editing one. */
type Editing = { readonly open: false } | { readonly open: true; readonly destination: Row | null };

/** Two rows of four, as the board opens; the rest come with "Show 6 more". */
const FIRST_CARDS = 8;

/** Four across beside the full menu, three on a small desktop, two on a tablet, one on a phone. */
function PlaceGrid({
  children,
  testID,
}: {
  readonly children: ReactNode;
  readonly testID: string;
}) {
  const { isRailExpanded } = useWindowClass();
  return (
    <Grid columns={{ base: 1, md: 2, lg: isRailExpanded ? 4 : 3 }} gap={4} testID={testID}>
      {children}
    </Grid>
  );
}

function DestinationsLoading() {
  return (
    <PlaceGrid testID="destinations-loading">
      <Skeleton className="h-72 w-full rounded-2xl" />
      <Skeleton className="h-72 w-full rounded-2xl" />
      <Skeleton className="h-72 w-full rounded-2xl" />
      <Skeleton className="h-72 w-full rounded-2xl" />
    </PlaceGrid>
  );
}

interface PlacesProps {
  readonly destinations: readonly Row[];
  readonly words: string;
  readonly onOpen: ((destination: Row) => void) | undefined;
}

/** The places' cards: the first eight, then the rest on request; a search shows every match. */
function Places({ destinations, words, onOpen }: PlacesProps) {
  const [showsAll, setShowsAll] = useState(false);
  const found = searchDestinations(destinations, words);
  if (found.length === 0) {
    return (
      <EmptyState
        title="No place matches"
        description="Try fewer letters, or the state’s name."
        testID="destinations-none-match"
      />
    );
  }
  const shown = showsAll || words !== "" ? found : found.slice(0, FIRST_CARDS);
  return (
    <Stack gap={5}>
      <PlaceGrid testID="destinations-grid">
        {shown.map((destination) => (
          <DestinationCard key={destination.id} destination={destination} onOpen={onOpen} />
        ))}
      </PlaceGrid>
      {shown.length < found.length ? (
        <Button
          variant="night"
          onPress={() => setShowsAll(true)}
          className="self-center"
          testID="destinations-show-more"
        >
          {`Show ${found.length - shown.length} more`}
        </Button>
      ) : null}
    </Stack>
  );
}

interface BodyProps {
  readonly destinations: UseQueryResult<Row[]>;
  readonly words: string;
  readonly onAdd: (() => void) | undefined;
  readonly onOpen: ((destination: Row) => void) | undefined;
}

function DestinationsBody({ destinations, words, onAdd, onOpen }: BodyProps) {
  const goToSignIn = useGoToSignIn();
  if (destinations.isPending) return <DestinationsLoading />;
  if (destinations.isError) {
    return (
      <QueryErrorState
        error={destinations.error}
        onRetry={() => void destinations.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to view the destinations",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  if (destinations.data.length === 0) {
    return (
      <EmptyState
        title="No destinations yet"
        description="Every hotel belongs to a place. Add the first one, then its hotels."
        action={onAdd ? { label: "Add a place", onPress: onAdd } : undefined}
        testID="destinations-empty"
      />
    );
  }
  return <Places destinations={destinations.data} words={words} onOpen={onOpen} />;
}

interface HeaderProps {
  readonly destinations: readonly Row[] | undefined;
  readonly words: string;
  readonly onSearch: (words: string) => void;
  readonly onAdd: (() => void) | undefined;
}

/** The same in the team's new look: the search under the title at a desk, behind a round button on a phone. */
function DestinationsTop({ destinations, words, onSearch, onAdd }: HeaderProps) {
  const isWide = useLayoutAt("md");
  const search = { label: "Search places", words, onSearch, testID: "destinations-search" };
  // With no place yet, the empty page's one button adds the first.
  const canAdd = onAdd && destinations?.length !== 0;
  return (
    <Stack gap={4}>
      <TeamListHeader
        title={destinationsTitle(destinations)}
        subtitle={onWebsiteNote(destinations)}
        search={search}
        add={
          canAdd
            ? { label: "Add a place", press: { onPress: onAdd }, testID: "destination-new" }
            : undefined
        }
      />
      {isWide ? <ListTools search={search} /> : null}
    </Stack>
  );
}

/** The count, how many the website lists, the search, and the gold Add a place for a role that may. */
function DestinationsHeader({ destinations, onSearch, onAdd }: Omit<HeaderProps, "words">) {
  const goBack = useBackTo("/hotels-admin");
  const { isDesktop, isRailExpanded } = useWindowClass();
  const isListed = useIsListed(isRailExpanded);
  const search = (
    <SearchField
      label="Search places"
      onSearch={onSearch}
      className={isDesktop ? "w-72" : undefined}
      testID="destinations-search"
    />
  );
  return (
    <Stack gap={4}>
      <ScreenHeader
        title={destinationsTitle(destinations)}
        subtitle={onWebsiteNote(destinations)}
        // The full menu lists the hotels above this page, so only narrower windows need the way back.
        onBack={isListed ? undefined : goBack}
        backLabel="Back to hotels"
        actions={
          <>
            {isDesktop ? search : null}
            {/* With no place yet, the empty page's one button adds the first. */}
            {onAdd && destinations?.length !== 0 ? (
              <Button icon="plus" onPress={onAdd} testID="destination-new">
                Add a place
              </Button>
            ) : null}
          </>
        }
      />
      {isDesktop ? null : search}
    </Stack>
  );
}

export interface DestinationsScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * The places a hotel can be filed under (Admin-Destinations, TW-20): a picture card each, with how many
 * hotels it has and whether the website lists it. The Hotel team and Super Admin add one, edit one from its
 * card and switch it on or off the website; every other role reads. Gated server-side.
 *
 *   <DestinationsScreen tabBar={<AppTabBar />} />
 */
export function DestinationsScreen({ tabBar }: DestinationsScreenProps) {
  const destinations = useStaffDestinations();
  const { canCreate, canUpdate } = useDestinationPermissions();
  const [words, setWords] = useState("");
  const isNewLook = use(TeamLookContext) !== null;
  const [editing, setEditing] = useState<Editing>({ open: false });
  const add = canCreate ? () => setEditing({ open: true, destination: null }) : undefined;
  const open = canUpdate
    ? (destination: Row) => setEditing({ open: true, destination })
    : undefined;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        isNewLook ? (
          <DestinationsTop
            destinations={destinations.data}
            words={words}
            onSearch={setWords}
            onAdd={add}
          />
        ) : (
          <DestinationsHeader destinations={destinations.data} onSearch={setWords} onAdd={add} />
        )
      }
    >
      <DestinationsBody destinations={destinations} words={words} onAdd={add} onOpen={open} />
      <DestinationEditSheet
        open={editing.open}
        destination={editing.open ? editing.destination : null}
        onClose={() => setEditing({ open: false })}
      />
    </Screen>
  );
}
