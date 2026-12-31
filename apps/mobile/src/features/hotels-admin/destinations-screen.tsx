import { useState, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { useStaffDestinations } from "@ampm/api-client";
import type { DestinationListItemView } from "@ampm/core";
import { EmptyState, QueryErrorState, Screen, Stack, useLayoutAt } from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import { TeamListHeader } from "@/components/team-list-header";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { DestinationEditSheet } from "./destination-edit-sheet";
import { destinationsNote, searchDestinations } from "./destinations.format";
import { DestinationsTable } from "./destinations-table";
import { TableLoading } from "./table-card";
import { useDestinationPermissions } from "./use-destination-permissions";

type Place = DestinationListItemView;
/** The sheet's state: shut, adding a place (null), or editing one. */
type Editing =
  { readonly open: false } | { readonly open: true; readonly destination: Place | null };

interface BodyProps {
  readonly destinations: UseQueryResult<Place[]>;
  readonly words: string;
  readonly onAdd: (() => void) | undefined;
  readonly onOpen: ((destination: Place) => void) | undefined;
}

function DestinationsBody({ destinations, words, onAdd, onOpen }: BodyProps) {
  const goToSignIn = useGoToSignIn();
  if (destinations.isPending) return <TableLoading testID="destinations-loading" />;
  if (destinations.isError) {
    return (
      <QueryErrorState
        error={destinations.error}
        onRetry={() => void destinations.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to view the places",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  if (destinations.data.length === 0) {
    return (
      <EmptyState
        title="No places yet"
        description="Every hotel belongs to a place. Add the first one, then its hotels."
        action={onAdd ? { label: "Add a place", onPress: onAdd } : undefined}
        testID="destinations-empty"
      />
    );
  }
  const found = searchDestinations(destinations.data, words);
  if (found.length === 0) {
    return (
      <EmptyState
        title="No place matches"
        description="Try fewer letters, or the state’s name."
        testID="destinations-none-match"
      />
    );
  }
  return <DestinationsTable destinations={found} onOpen={onOpen} />;
}

interface HeaderProps {
  readonly destinations: readonly Place[] | undefined;
  readonly words: string;
  readonly onSearch: (words: string) => void;
  readonly onAdd: (() => void) | undefined;
}

/** How many places and hotels there are, the search, and the gold Add a place for a role that may. */
function DestinationsTop({ destinations, words, onSearch, onAdd }: HeaderProps) {
  const goBack = useBackTo("/hotels-admin");
  const isListed = useIsListed(useWindowClass().isRailExpanded);
  const search = { label: "Find a place", words, onSearch, testID: "destinations-search" };
  // With no place yet, the empty page's one button adds the first.
  const canAdd = onAdd && destinations?.length !== 0;
  return (
    <Stack gap={4}>
      <TeamListHeader
        title="Places"
        subtitle={destinationsNote(destinations)}
        onBack={isListed ? undefined : goBack}
        search={search}
        add={
          canAdd
            ? { label: "Add a place", press: { onPress: onAdd }, testID: "destination-new" }
            : undefined
        }
      />
      {useLayoutAt("md") ? <ListTools search={search} /> : null}
    </Stack>
  );
}

export interface DestinationsScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * The places a hotel can be filed under (APlacesTeam, TW-20): where each is, how many hotels it has, its best months
 * and whether the website lists it. The Hotel team and Super Admin add one, edit one and switch it on or off the
 * website; every other role reads. Gated server-side.
 *
 *   <DestinationsScreen tabBar={<AppTabBar />} />
 */
export function DestinationsScreen({ tabBar }: DestinationsScreenProps) {
  const destinations = useStaffDestinations();
  const { canCreate, canUpdate } = useDestinationPermissions();
  const [words, setWords] = useState("");
  const [editing, setEditing] = useState<Editing>({ open: false });
  const add = canCreate ? () => setEditing({ open: true, destination: null }) : undefined;
  const open = canUpdate
    ? (destination: Place) => setEditing({ open: true, destination })
    : undefined;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <DestinationsTop
          destinations={destinations.data}
          words={words}
          onSearch={setWords}
          onAdd={add}
        />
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
