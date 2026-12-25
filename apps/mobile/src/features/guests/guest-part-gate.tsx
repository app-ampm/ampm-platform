import type { ReactNode } from "react";

import { useMe } from "@ampm/api-client";
import { EmptyState, QueryErrorState, type EmptyStateProps } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { GUESTS_OFF } from "./guests.format";
import { useGuestPermissions } from "./use-guest-permissions";

export interface GuestPartGateProps<Part> {
  readonly query: {
    readonly data: Part | undefined;
    readonly isError: boolean;
    readonly error: unknown;
    readonly refetch: () => unknown;
  };
  /** Null for somebody on no wedding, undefined until their weddings are read. */
  readonly projectId: string | null | undefined;
  readonly canOpen: boolean;
  /** What a role reads that has no such page. */
  readonly notTheirs: Pick<EmptyStateProps, "icon" | "title" | "description">;
  /** What will show here once they are on a wedding's team: "The rooms show here". */
  readonly shows: string;
  /** Over the way to sign in again: "Sign in to view the rooms". */
  readonly signIn: string;
  readonly loading: ReactNode;
  readonly children: (part: Part, projectId: string) => ReactNode;
  /** Of its "<testID>-no-wedding". */
  readonly testID: string;
}

/**
 * What a page about the guests of one wedding shows, or why there is nothing to show: it is switched off, it is not
 * theirs, they are on no wedding yet, or it could not be read.
 *
 *   <GuestPartGate query={rooming} {...{ projectId, canOpen, notTheirs }} …>{(board) => <Board … />}</GuestPartGate>
 */
export function GuestPartGate<Part>(props: GuestPartGateProps<Part>) {
  const { query, projectId, canOpen, notTheirs, shows, signIn, loading, children, testID } = props;
  const { isOff } = useGuestPermissions();
  const isMeKnown = useMe().data !== undefined;
  const goToSignIn = useGoToSignIn();
  if (isMeKnown && !canOpen) {
    return <EmptyState {...(isOff ? GUESTS_OFF : notTheirs)} testID="guests-off" />;
  }
  if (projectId === null) {
    return (
      <EmptyState
        icon="heart"
        title="No wedding yet"
        description={`${shows} once you are on a wedding’s team.`}
        testID={`${testID}-no-wedding`}
      />
    );
  }
  if (query.data !== undefined && projectId) return children(query.data, projectId);
  if (!query.isError) return loading;
  return (
    <QueryErrorState
      error={query.error}
      onRetry={() => void query.refetch()}
      onSignIn={goToSignIn}
      signIn={{ title: signIn }}
    />
  );
}
