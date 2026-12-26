import type { ReactNode } from "react";

import { useMe } from "@ampm/api-client";
import { EmptyState, QueryErrorState, type EmptyStateProps } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { GUESTS_OFF, NOT_THEIR_GUESTS } from "./guests.format";
import { useGuestPermissions } from "./use-guest-permissions";

/** Something a page needs that could not be read, and the way to ask for it again. */
export interface GuestsUnread {
  readonly error: unknown;
  readonly refetch: () => unknown;
}

export interface GuestsUnreadStateProps {
  readonly unread: GuestsUnread;
  /** Over the way to sign in again: "Sign in to view the rooms". */
  readonly signIn: string;
}

/** Said in place of what could not be read: sign in again when the session is over, else try once more. */
export function GuestsUnreadState({ unread, signIn }: GuestsUnreadStateProps) {
  const goToSignIn = useGoToSignIn();
  return (
    <QueryErrorState
      error={unread.error}
      onRetry={() => void unread.refetch()}
      onSignIn={goToSignIn}
      signIn={{ title: signIn }}
    />
  );
}

export interface GuestsGateProps {
  readonly canOpen: boolean;
  /** What a role reads that has no such page; who works with the guests when left out. */
  readonly notTheirs?: Pick<EmptyStateProps, "icon" | "title" | "description"> | undefined;
  /** Over the way to sign in: "Sign in to view the rooms". */
  readonly signIn: string;
  /** Why the page knows no wedding to open on, from `useShownWedding`. */
  readonly unread?: GuestsUnread | null | undefined;
  readonly testID?: string | undefined;
  readonly children: ReactNode;
}

/**
 * A page about the guests, for whoever may open it. Else why not: nobody is signed in, who is asking or their weddings
 * could not be read, the guest list is switched off, or it is not theirs. Until that is known the page shows itself
 * loading.
 *
 *   <GuestsGate canOpen={canOpen} signIn="Sign in to view the guests"><GuestsList /></GuestsGate>
 */
export function GuestsGate(props: GuestsGateProps) {
  const { canOpen, notTheirs = NOT_THEIR_GUESTS, signIn, unread, children } = props;
  const me = useMe();
  const { isOff } = useGuestPermissions();
  // A failed /me is a session or a connection that is gone, not a refusal. Nothing else is asked for without it.
  if (me.isError && me.data === undefined) return <GuestsUnreadState unread={me} signIn={signIn} />;
  if (me.data !== undefined && !canOpen) {
    return (
      <EmptyState {...(isOff ? GUESTS_OFF : notTheirs)} testID={props.testID ?? "guests-off"} />
    );
  }
  if (unread) return <GuestsUnreadState unread={unread} signIn={signIn} />;
  return children;
}
