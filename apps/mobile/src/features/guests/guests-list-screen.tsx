import type { ReactNode } from "react";

import {
  useGuestCounts,
  useGuests,
  useHouseholdOptions,
  type CursorListResult,
} from "@ampm/api-client";
import type { GuestCounts, GuestListItem, HouseholdOptions } from "@ampm/core";
import {
  CAN_PICK_FILES,
  EmptyState,
  LoadMore,
  QueryErrorState,
  Screen,
  Stack,
  useLayoutAt,
} from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { TableLoading } from "@/features/hotels-admin/table-card";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

import { guestImportHref } from "./guest-import.format";
import {
  guestFilterCount,
  guestsMatchingOf,
  NO_ANSWER_YET,
  NO_GUEST_FILTERS,
} from "./guest-filters";
import { GuestsGate } from "./guests-gate";
import { GuestsHeader } from "./guests-header";
import { GuestsRows } from "./guests-rows";
import { GuestsSide } from "./guests-side";
import { GuestsTable } from "./guests-table";
import { GuestsToolbar } from "./guests-toolbar";
import { householdHref, newHouseholdHref } from "./guests.format";
import { RepliesBand } from "./replies-band";
import { useGuestPermissions } from "./use-guest-permissions";
import { useGuestWeddings, type GuestWeddings } from "./use-guest-weddings";
import { useGuestsState, type GuestsOpenAt, type GuestsState } from "./use-guests-state";

/** Over the way to sign in, whichever part of the page could not be read. */
const SIGN_IN = "Sign in to view the guests";

interface BodyProps {
  readonly guests: CursorListResult<GuestListItem>;
  readonly state: GuestsState;
  readonly weddings: GuestWeddings;
  readonly options: HouseholdOptions | undefined;
}

interface MainProps extends BodyProps {
  readonly counts: GuestCounts | undefined;
}

/** Nobody on the list yet, with the ways to the first: the family's file where one can be picked, or a household. */
function NobodyYet({ projectId }: { readonly projectId: string | null }) {
  const link = usePageLink();
  const { canCreate } = useGuestPermissions();
  const bringIn = { label: "Import guests", ...link(guestImportHref(projectId)) };
  const add = { label: "Add a household", ...link(newHouseholdHref(projectId)) };
  const [first, second] = CAN_PICK_FILES ? [bringIn, add] : [add];
  return (
    <EmptyState
      icon="users"
      title="Nobody on the list yet"
      description={
        canCreate
          ? "Add the first household: the people who are invited, and answer, together. A family’s file brings in many at once."
          : "Guests show here once the RSVP team adds them."
      }
      action={canCreate ? { ...first, variant: "primary" } : undefined}
      secondaryAction={canCreate ? second : undefined}
      testID="guests-none-yet"
    />
  );
}

/** Nothing to list: nobody matches, or nobody on the list yet. */
function GuestsEmpty({ state }: Pick<BodyProps, "state">) {
  const hasFilters = guestFilterCount(state.filters) > 0;
  if (state.search === "" && state.side === null && !hasFilters) {
    return <NobodyYet projectId={state.projectId ?? null} />;
  }
  return (
    <EmptyState
      reason="noMatch"
      title="No guests match"
      description="Try part of a name or a mobile number, or fewer filters."
      action={
        hasFilters
          ? { label: "Clear filters", onPress: () => state.setFilters(NO_GUEST_FILTERS) }
          : undefined
      }
      testID="guests-none-match"
    />
  );
}

function GuestsBody({ guests, state, weddings, options }: BodyProps) {
  const isTable = useLayoutAt("md");
  const link = usePageLink();
  const goToSignIn = useGoToSignIn();
  if (guests.isPending) return <TableLoading testID="guests-loading" />;
  if (guests.isError) {
    return (
      <QueryErrorState
        error={guests.error}
        onRetry={guests.refetch}
        onSignIn={goToSignIn}
        signIn={{ title: SIGN_IN }}
      />
    );
  }
  if (guests.items.length === 0) return <GuestsEmpty state={state} />;
  const List = isTable ? GuestsTable : GuestsRows;
  const { picked, togglePicked } = state;
  return (
    <Stack gap={4.5}>
      <List
        guests={guests.items}
        linkTo={({ projectId, household }) => link(householdHref(projectId, household.id))}
        functions={options?.functions}
        weddingOf={state.projectId === null ? weddings.nameOf : undefined}
        picking={picked ? { picked, onToggle: togglePicked } : undefined}
      />
      <LoadMore
        hasMore={guests.hasMore}
        loading={guests.isLoadingMore}
        failed={guests.loadMoreError}
        onLoadMore={guests.loadMore}
        testID="guests-load-more"
      />
    </Stack>
  );
}

/** What the page shows of the wedding it is on, asked for once that is known. */
function useShownGuests(state: GuestsState) {
  const { canOpen, canEdit } = useGuestPermissions();
  const { projectId, filters, search, side, sort } = state;
  const isKnown = canOpen && projectId !== undefined;
  const asked = {
    ...(projectId ? { projectId } : {}),
    // A list over many weddings has the filters every wedding can be asked.
    ...guestsMatchingOf(filters, search),
  };
  const counts = useGuestCounts(asked, { enabled: isKnown }).data;
  const guests = useGuests(
    { ...asked, ...(side ? { side } : {}), sort },
    { keepPreviousData: true, enabled: isKnown },
  );
  const options = useHouseholdOptions(projectId ?? "", { enabled: Boolean(projectId) && canEdit });
  return { counts, guests, options: projectId ? options.data : undefined };
}

/** The list with what stands over it. */
function GuestsMain({ guests, state, weddings, options, counts }: MainProps) {
  return (
    <Stack gap={6}>
      <GuestsToolbar state={state} counts={counts} options={options} shown={guests.items} />
      <GuestsBody guests={guests} state={state} weddings={weddings} options={options} />
    </Stack>
  );
}

/** One wedding's guests under how they answer, and at a desk beside whom to call; the guests of many are the list alone. */
function GuestsParts(props: MainProps) {
  const { state } = props;
  const { projectId, filters, setFilters } = state;
  const { replies } = useGuestPermissions();
  const hasSide = useLayoutAt("xl");
  if (projectId === null) return <GuestsMain {...props} />;
  // Until the wedding is known the list already stands where it will, so that words typed early stay in the search.
  const showQuiet = (): void => setFilters({ ...filters, attendance: NO_ANSWER_YET });
  return (
    <Stack gap={8}>
      {projectId && replies.canRead ? (
        <RepliesBand projectId={projectId} onQuiet={showQuiet} />
      ) : null}
      {hasSide ? (
        <PageColumns
          look="close"
          ratio={2.5}
          main={<GuestsMain {...props} />}
          side={projectId ? <GuestsSide key={projectId} projectId={projectId} /> : null}
        />
      ) : (
        <GuestsMain {...props} />
      )}
    </Stack>
  );
}

/** The wedding its address names (else the page opens on the soonest), and what the list is narrowed to. */
export interface GuestsListScreenProps extends GuestsOpenAt {
  readonly tabBar?: ReactNode;
}

/**
 * TW-50, the guests of the weddings somebody is on (AGuests, D-357): how they answer, then a table from 768 and rows on a phone, by
 * wedding, by side and by what they eat, are asked to or answered. The RSVP team, the Project Manager and the Super Admin add
 * households, and ask many guests to functions at once. The server answers that there is nothing here while the guest
 * list is switched off.
 *
 *   <GuestsListScreen weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function GuestsListScreen({ tabBar, ...opensAt }: GuestsListScreenProps) {
  const { canOpen } = useGuestPermissions();
  const weddings = useGuestWeddings();
  const state = useGuestsState(weddings, opensAt);
  const { counts, guests, options } = useShownGuests(state);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<GuestsHeader state={state} weddings={weddings} counts={counts} />}
    >
      <GuestsGate canOpen={canOpen} unread={state.unread} signIn={SIGN_IN}>
        <GuestsParts {...{ guests, state, weddings, options, counts }} />
      </GuestsGate>
    </Screen>
  );
}
