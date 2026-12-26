import { useEffect, useState } from "react";

import { useIsOnline, usePhoneStanding } from "@ampm/api-client";

import { stripWords, type StripWords } from "./strip-words";

/** A change that AMPM takes is gone from the list long before this. */
export const SLOW_MS = 10_000;

/** Whether something has been true for longer than it should be. */
function useIsLasting(isTrue: boolean): boolean {
  const [isLasting, setLasting] = useState(false);
  useEffect(() => {
    if (!isTrue) return;
    const timer = setTimeout(() => setLasting(true), SLOW_MS);
    return () => {
      clearTimeout(timer);
      setLasting(false);
    };
  }, [isTrue]);
  return isTrue && isLasting;
}

/**
 * What the strip over every page says now; null while there is a signal and nothing waits.
 *
 *   const words = useStripWords();
 *   return words ? <OfflineBanner title={words.title} … /> : null;
 */
export function useStripWords(): StripWords | null {
  const isOnline = useIsOnline();
  const standing = usePhoneStanding();
  const isSlow = useIsLasting(isOnline && (standing?.waiting.length ?? 0) > 0);
  return stripWords({ isOnline, standing, isSlow, now: new Date() });
}
