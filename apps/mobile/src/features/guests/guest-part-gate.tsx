import type { ReactNode } from "react";

import { EmptyState, type EmptyStateProps } from "@ampm/ui";

import { GuestsGate, GuestsUnreadState, type GuestsUnread } from "./guests-gate";

interface PartProps<Part> {
  readonly query: GuestsUnread & {
    readonly data: Part | undefined;
    readonly isError: boolean;
  };
  /** Null for somebody on no wedding, undefined until their weddings are read. */
  readonly projectId: string | null | undefined;
  /** What will show here once they are on a wedding's team: "The rooms show here". */
  readonly shows: string;
  /** Over the way to sign in again: "Sign in to view the rooms". */
  readonly signIn: string;
  readonly loading: ReactNode;
  readonly children: (part: Part, projectId: string) => ReactNode;
  /** Of its "<testID>-no-wedding". */
  readonly testID: string;
}

function GuestPart<Part>(props: PartProps<Part>) {
  const { query, projectId, shows, signIn, loading, children, testID } = props;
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
  return <GuestsUnreadState unread={query} signIn={signIn} />;
}

export interface GuestPartGateProps<Part> extends PartProps<Part> {
  readonly canOpen: boolean;
  /** What a role reads that has no such page. */
  readonly notTheirs: Pick<EmptyStateProps, "icon" | "title" | "description">;
  /** Why their weddings could not be read, from `useShownWedding`. */
  readonly unread: GuestsUnread | null;
}

/**
 * What a page about the guests of one wedding shows, or why there is nothing to show: nobody is signed in, it is
 * switched off, it is not theirs, they are on no wedding yet, or it could not be read.
 *
 *   <GuestPartGate query={rooming} {...{ projectId, unread, canOpen, notTheirs }} …>{(board) => <Board … />}</GuestPartGate>
 */
export function GuestPartGate<Part>(props: GuestPartGateProps<Part>) {
  const { canOpen, notTheirs, unread, ...part } = props;
  return (
    <GuestsGate {...{ canOpen, notTheirs, unread }} signIn={part.signIn}>
      <GuestPart {...part} />
    </GuestsGate>
  );
}
