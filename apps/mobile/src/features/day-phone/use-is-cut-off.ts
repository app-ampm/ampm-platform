import { useIsOnline, usePhoneStanding } from "@ampm/api-client";

/**
 * Whether this phone goes on by itself: there is no signal, and a wedding of its owner's opens on it. What it doesn't keep is
 * then left out of a page, which says once what needs a signal, rather than each part of it failing in its own place.
 *
 *   if (useIsCutOff()) return <Text>The money needs a signal.</Text>;
 */
export function useIsCutOff(): boolean {
  const isOnline = useIsOnline();
  const opens = usePhoneStanding()?.opens ?? 0;
  return opens > 0 && !isOnline;
}
