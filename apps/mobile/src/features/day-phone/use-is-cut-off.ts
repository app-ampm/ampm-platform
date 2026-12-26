import { useIsOnline, usePhoneStanding } from "@ampm/api-client";

/**
 * Whether this phone goes on by itself: there is no signal, and it keeps its owner's weddings. What it doesn't keep is
 * then left out of a page, which says once what needs a signal, rather than each part of it failing in its own place.
 *
 *   if (useIsCutOff()) return <Text>The money needs a signal.</Text>;
 */
export function useIsCutOff(): boolean {
  const isOnline = useIsOnline();
  return usePhoneStanding() !== null && !isOnline;
}
