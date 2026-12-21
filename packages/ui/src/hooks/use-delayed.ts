import { useEffect, useState } from "react";

/** How long a wait may last before it needs saying: shorter ones would only flash a message. */
const NOTICE_DELAY_MS = 600;

/**
 * Whether something has been on screen for longer than a moment. A loading page that is usually over at
 * once draws nothing until then, so it never flickers, and is not left blank when the network is slow.
 *
 *   const isSlow = useDelayed();
 *   return isSlow ? <Text>Opening AMPM</Text> : null;
 */
export function useDelayed(delayMs = NOTICE_DELAY_MS): boolean {
  const [isDue, setIsDue] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsDue(true), delayMs);
    return () => clearTimeout(timer);
  }, [delayMs]);
  return isDue;
}
