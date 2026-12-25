import { useEffect, useState } from "react";

const MINUTE_MS = 60_000;

/**
 * The time, moving on once a minute while the page is open: for a list that says how long somebody has waited,
 * whether or not anything new was read.
 *
 *   const now = useMinute();
 */
export function useMinute(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), MINUTE_MS);
    return () => clearInterval(timer);
  }, []);
  return now;
}
