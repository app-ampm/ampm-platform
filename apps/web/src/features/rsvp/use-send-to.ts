import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Sends a guest to the page they have to be on, in place of this one; null stays. A page opened before its step (a
 * bookmark, a session that ended) leads back to where the reply begins.
 *
 *   useSendTo(session === null ? RSVP_ROUTES.welcome : null);
 */
export function useSendTo(path: string | null): void {
  const router = useRouter();
  useEffect(() => {
    if (path !== null) router.replace(path);
  }, [path, router]);
}
