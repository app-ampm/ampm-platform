import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";

import { useSignOut as useServerSignOut } from "@ampm/api-client";

import { env } from "@/lib/env";
import { PUSH_PHONE } from "@/lib/push/push-phone";
import { dropSession, getAccessToken, setAccessToken } from "@/lib/session";

import { askHeldPage } from "./held-pages";
import { leaveForSignIn } from "./leave-for-sign-in";

/** Leaves for sign-in once `end` has let go of the session, with nothing of it left on the pages. */
function useLeaving(end: () => void): () => void {
  const router = useRouter();
  const queryClient = useQueryClient();
  const leave = (): void => {
    void PUSH_PHONE.forget();
    end();
    queryClient.clear();
    leaveForSignIn(router);
  };
  return () => {
    if (!askHeldPage(leave)) leave();
  };
}

/**
 * Signs out: stops pushes on this phone, which works without a connection, so the previous person's
 * never reach the next one (D-246); lets go of the token and of what the phone kept with it, at once and
 * whether or not AMPM can be reached (D-412), then ends AMPM's session with that token; clears (not just invalidates) the cached server data so the next person never
 * sees the previous one's, and returns to sign-in. A page with something unsaved on it asks first,
 * whichever page this was pressed on. Used by the account screen and the staff rail; screens keep no
 * sign-out of their own.
 *
 *   const signOut = useSignOut();
 *   <Button variant="secondary" onPress={signOut}>Sign out</Button>
 */
export function useSignOut(): () => void {
  const { mutateAsync } = useServerSignOut();
  return useLeaving(() => {
    const accessToken = getAccessToken();
    setAccessToken(null);
    if (accessToken === null || env.EXPO_PUBLIC_IDENTITY_PROVIDER !== "ampm") return;
    // Best effort: a session nobody can use any more also ends by itself (D-142).
    void mutateAsync({ accessToken }).catch(() => undefined);
  });
}

/**
 * The way back to sign-in from a session AMPM has ended: there is nothing to sign out of, and what its owner did without a
 * signal waits for them (D-413).
 *
 *   const leave = useLeaveEndedSession();
 */
export const useLeaveEndedSession = (): (() => void) => useLeaving(dropSession);
