import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";

import { setAccessToken, type TokenPersistence } from "@/lib/session";

/**
 * Starts the session a sign-in granted: stores the access token, clears the query cache and lets the
 * "/" gate route by principal type (staff, client or demo). Clear, not just invalidate, so a new
 * principal never sees the previous one's cached data.
 *
 * `persistence` is how long the device keeps it (D-231): a client's "Remember this device" choice, kept
 * across restarts (`device`, the default) or only until the browser or app closes (`session`).
 *
 *   const startSession = useStartSession(); // startSession(grant.accessToken, "session")
 */
export function useStartSession(): (accessToken: string, persistence?: TokenPersistence) => void {
  const router = useRouter();
  const queryClient = useQueryClient();
  return (accessToken, persistence = "device") => {
    setAccessToken(accessToken, persistence);
    queryClient.clear();
    router.replace("/");
  };
}
