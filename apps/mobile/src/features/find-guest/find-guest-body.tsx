import { useState } from "react";

import { useCheckIns, useGuests } from "@ampm/api-client";
import type { FunctionCheckIns, WeddingProjectSummary } from "@ampm/core";
import {
  EmptyState,
  LoadMore,
  QueryErrorState,
  Skeleton,
  Stack,
  type QueryErrorStateProps,
} from "@ampm/ui";

import { SearchField } from "@/components/search-field";
import { functionAtDoor, WHILE_THEY_COME_MS } from "@/features/check-ins/check-ins.format";
import { DoorCard } from "@/features/check-ins/door-card";
import { useCheckInPermissions } from "@/features/check-ins/use-check-in-permissions";
import { GuestsGate, type GuestsUnread } from "@/features/guests/guests-gate";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { useMinute } from "@/features/inbox/use-minute";
import { useTravelPermissions } from "@/features/travel/use-travel-permissions";
import { useGoToSignIn } from "@/navigation/sign-in";

import { foundHomes } from "./found-homes";
import { FoundList } from "./found-list";

/** Enough for one name; more come at a press. */
const FOUND_AT_ONCE = 30;

interface FoundProps {
  readonly projectId: string;
  readonly words: string;
  readonly wedding: WeddingProjectSummary | undefined;
  /** The function whose guests come now; none on any other day. */
  readonly door: FunctionCheckIns | undefined;
}

function NotRead({ error, onRetry }: Pick<QueryErrorStateProps, "error" | "onRetry">) {
  const goToSignIn = useGoToSignIn();
  return (
    <QueryErrorState
      {...{ error, onRetry }}
      onSignIn={goToSignIn}
      signIn={{ title: "Sign in to find a guest" }}
    />
  );
}

/** Whom the words find, the households in the order of their names. */
function Found({ projectId, words, wedding, door }: FoundProps) {
  const { canMark: canCheckIn } = useCheckInPermissions(wedding);
  const { canChange } = useTravelPermissions(wedding);
  const guests = useGuests(
    { projectId, search: words, sort: "household", limit: FOUND_AT_ONCE },
    { keepPreviousData: true },
  );
  if (guests.isError) return <NotRead error={guests.error} onRetry={guests.refetch} />;
  if (guests.isPending)
    return <Skeleton className="h-40 w-full rounded-xl" testID="found-loading" />;
  const homes = foundHomes(guests.items);
  if (homes.length === 0) {
    return (
      <EmptyState
        reason="noMatch"
        title="Nobody like that is on the list"
        description="Try part of a name, the family’s name or a few digits of their number."
        testID="found-none"
      />
    );
  }
  return (
    <FoundList {...{ projectId, homes, door, canCheckIn }} canMark={canChange}>
      <LoadMore
        hasMore={guests.hasMore}
        loading={guests.isLoadingMore}
        failed={guests.loadMoreError}
        onLoadMore={guests.loadMore}
        testID="found-more"
      />
    </FoundList>
  );
}

/** The function whose guests come now, for whoever may check them in; read again and again while they do. */
function useDoorNow({ projectId, wedding }: Pick<FoundProps, "projectId" | "wedding">) {
  const now = useMinute();
  const { canOpen } = useCheckInPermissions(wedding);
  const functions = useCheckIns(projectId, { enabled: canOpen }).data?.functions ?? [];
  const door = functionAtDoor(functions, now);
  const isOn = canOpen && door !== undefined;
  useCheckIns(projectId, {
    ...{ enabled: canOpen, refetchInterval: isOn ? WHILE_THEY_COME_MS : undefined },
  });
  return { door: isOn ? door : undefined, now };
}

function Search({ projectId, wedding }: Pick<FoundProps, "projectId" | "wedding">) {
  const [words, setWords] = useState("");
  const { door, now } = useDoorNow({ projectId, wedding });
  return (
    <Stack gap={4.5}>
      <SearchField
        autoFocus
        label="Find a guest"
        hint="Name, family or mobile number"
        onSearch={setWords}
        testID="find-guest-search"
      />
      {door && words === "" ? <DoorCard entry={door} now={now} /> : null}
      {words === "" ? (
        <EmptyState
          icon="search"
          title="Who are you looking for?"
          description="You see where they sleep, how they come, what they eat and whom to ring."
          testID="find-guest-start"
        />
      ) : (
        <Found {...{ projectId, words, wedding, door }} />
      )}
    </Stack>
  );
}

interface OpenProps {
  /** Null for somebody on no wedding, undefined until their weddings are read. */
  readonly projectId: string | null | undefined;
  readonly wedding: WeddingProjectSummary | undefined;
}

function OpenBody({ projectId, wedding }: OpenProps) {
  if (projectId === null) {
    return (
      <EmptyState
        icon="heart"
        title="No wedding yet"
        description="You find its guests here once you are on a wedding’s team."
        testID="find-guest-no-wedding"
      />
    );
  }
  if (!projectId) {
    return <Skeleton className="h-12 w-full rounded-full" testID="find-guest-loading" />;
  }
  return <Search key={projectId} {...{ projectId, wedding }} />;
}

export interface FindGuestBodyProps extends OpenProps {
  /** Why their weddings could not be read. */
  readonly unread: GuestsUnread | null;
}

/**
 * The search and whom it found, or why there is nothing to search. Another wedding starts it anew.
 *
 *   <FindGuestBody {...{ projectId, unread, wedding }} />
 */
export function FindGuestBody({ unread, ...open }: FindGuestBodyProps) {
  const { canOpen } = useGuestPermissions();
  return (
    <GuestsGate {...{ canOpen, unread }} signIn="Sign in to find a guest">
      <OpenBody {...open} />
    </GuestsGate>
  );
}
