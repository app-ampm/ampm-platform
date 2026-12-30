import { useQueryClient } from "@tanstack/react-query";
import { useRouter, type Href } from "expo-router";

import { useApiClient, useSignOut as useServerSignOut } from "@ampm/api-client";

import { env } from "@/lib/env";
import { forgetPictures } from "@/lib/pictures";
import { PUSH_PHONE } from "@/lib/push/push-phone";
import { dropSession, getAccessToken, setAccessToken } from "@/lib/session";

import { askHeldPage, isPageHeld } from "./held-pages";
import { leaveForSignIn } from "./leave-for-sign-in";
import { signInAndReturn } from "./return-address";
import { askAboutUpdates } from "./updates-question";

/**
 * Leaves for sign-in, asking nobody, once `end` has let go of the session, with nothing of it left on the pages.
 * `signIn` says where that is.
 */
function useLeaving(end: () => void, signIn: () => Href = () => "/sign-in"): () => void {
  const router = useRouter();
  const queryClient = useQueryClient();
  return () => {
    const next = signIn();
    void PUSH_PHONE.forget();
    end();
    queryClient.clear();
    void forgetPictures();
    leaveForSignIn(router, next);
  };
}

/** A page with something unsaved on it asks first. */
const unlessHeld = (leave: () => void): void => {
  if (!askHeldPage(leave)) leave();
};

/**
 * Signs out: stops pushes on this phone, which works without a connection, so the previous person's
 * never reach the next one (D-246); lets go of the token and of what the phone kept with it, at once and
 * whether or not AMPM can be reached (D-412), then ends AMPM's session with that token; clears (not just invalidates) the cached server data and the
 * pictures so the next person never sees the previous one's, and returns to sign-in. A page with something unsaved on it asks first,
 * whichever page this was pressed on; so does a phone with updates on it that AMPM hasn't got, once for both (D-415).
 * Used by the account screen and the staff rail; screens keep no sign-out of their own.
 *
 *   const signOut = useSignOut();
 *   <Button variant="secondary" onPress={signOut}>Sign out</Button>
 */
export function useSignOut(): () => void {
  const { mutateAsync } = useServerSignOut();
  const { held } = useApiClient();
  const leave = useLeaving(() => {
    const accessToken = getAccessToken();
    setAccessToken(null);
    if (accessToken === null || env.EXPO_PUBLIC_IDENTITY_PROVIDER !== "ampm") return;
    // Best effort: a session nobody can use any more also ends by itself (D-142).
    void mutateAsync({ accessToken }).catch(() => undefined);
  });
  const askFirst = (count: number | null): void => {
    const isAsked = count !== 0 && askAboutUpdates({ count, hasPage: isPageHeld(), leave });
    if (!isAsked) unlessHeld(leave);
  };
  return () => {
    if (held === undefined) return unlessHeld(leave);
    const pressedBy = getAccessToken();
    void held.unsent().then((count) => {
      // Somebody else may have signed in while the phone's file was asked.
      if (getAccessToken() === pressedBy) askFirst(count);
    });
  };
}

/**
 * The way back to sign-in from a session AMPM has ended: there is nothing to sign out of, and what its owner did without a
 * signal waits for them (D-413). Signing in again opens the page they were on (D-466); signing out leaves no such trace
 * for whoever is next.
 *
 *   const leave = useLeaveEndedSession();
 */
export function useLeaveEndedSession(): () => void {
  const leave = useLeaving(dropSession, signInAndReturn);
  return () => unlessHeld(leave);
}
