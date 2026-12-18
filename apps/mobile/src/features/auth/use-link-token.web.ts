import { useState } from "react";

import { firstToken, tokenInFragment } from "./link-token";

/**
 * Takes the fragment's token out of the address bar and the history entry at once, so it is not left
 * on screen, in a bookmark or for the browser's back button; the page keeps its own copy.
 */
function takeFragmentToken(): string | undefined {
  const { location, history } = globalThis;
  if (!location || !history) return undefined;
  const token = tokenInFragment(location.hash);
  if (token) history.replaceState(history.state, "", `${location.pathname}${location.search}`);
  return token;
}

/**
 * The link's token on the web (D-232): from the fragment, read once and cleared from the address, or
 * from the query of a link sent before the move.
 *
 *   const token = useLinkToken(useLocalSearchParams<{ token?: string | string[] }>().token);
 */
export function useLinkToken(fromQuery: string | string[] | undefined): string | undefined {
  const [fromFragment] = useState(takeFragmentToken);
  return fromFragment ?? firstToken(fromQuery);
}
