import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";

import { useSignOut as useServerSignOut } from "@ampm/api-client";

import { env } from "@/lib/env";
import { PUSH_PHONE } from "@/lib/push/push-phone";
import { setAccessToken } from "@/lib/session";

import { askHeldPage } from "./held-pages";
import { leaveForSignIn } from "./leave-for-sign-in";

/**
 * Signs out: stops pushes on this phone, which works without a connection, so the previous person's
 * never reach the next one (D-246); ends the session (AMPM's server-side session and its token, or the
 * local dev-login token); clears (not just invalidates) the cached server data so the next person never
 * sees the previous one's, and returns to sign-in. A page with something unsaved on it asks first,
 * whichever page this was pressed on. Used by the account screen and the staff rail, and through
 * `useGoToSignIn` by the screens a 401 sends back to sign-in; screens keep no sign-out of their own.
 *
 *   const signOut = useSignOut();
 *   <Button variant="secondary" onPress={signOut}>Sign out</Button>
 */
export function useSignOut(): () => void {
  const router = useRouter();
  const queryClient = useQueryClient();
  const serverSignOut = useServerSignOut();
  const leave = (): void => {
    queryClient.clear();
    leaveForSignIn(router);
  };
  const signOut = (): void => {
    void PUSH_PHONE.forget();
    if (env.EXPO_PUBLIC_IDENTITY_PROVIDER === "ampm") {
      // End the server-side session with the token first (best effort), then drop it here (D-142).
      void serverSignOut
        .mutateAsync()
        .catch(() => undefined)
        .finally(() => {
          setAccessToken(null);
        });
    } else {
      setAccessToken(null);
    }
    leave();
  };
  return () => {
    if (!askHeldPage(signOut)) signOut();
  };
}
