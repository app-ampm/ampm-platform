import { useEffect, useState } from "react";

const MINUTE_MS = 60_000;

/**
 * The time, moving on as each minute turns while the page is open: for a clock on it, and for a list that says how long
 * somebody has waited, whether or not anything new was read.
 *
 *   const now = useMinute();
 */
export function useMinute(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const untilItTurns = MINUTE_MS - (now.getTime() % MINUTE_MS);
    const timer = setTimeout(() => setNow(new Date()), untilItTurns);
    return () => clearTimeout(timer);
  }, [now]);
  return now;
}
