import { useURL } from "expo-linking";

import { firstToken, tokenInFragment } from "./link-token";

/**
 * The link's token in the app (D-232): from the fragment of the URL that opened it, or from the query
 * of a link sent before the move.
 *
 *   const token = useLinkToken(useLocalSearchParams<{ token?: string | string[] }>().token);
 */
export function useLinkToken(fromQuery: string | string[] | undefined): string | undefined {
  const url = useURL();
  return (url ? tokenInFragment(url) : undefined) ?? firstToken(fromQuery);
}
