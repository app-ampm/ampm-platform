import { useEffect } from "react";

import { linkFromHash } from "./tab-link";

/**
 * Calls `onLink` when a private link arrives in the address bar of a page already open (pasted into the same tab, or
 * followed from a page there): only the fragment changes then, so the page is not loaded again. Taking the link out
 * with replaceState fires no hashchange, so this runs once for each link. `onLink` should be stable.
 *
 *   useLinkArrival(useCallback(() => dispatch({ type: "reopen" }), []));
 */
export function useLinkArrival(onLink: () => void): void {
  useEffect(() => {
    const onHashChange = () => {
      if (linkFromHash(window.location.hash) !== null) onLink();
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [onLink]);
}
