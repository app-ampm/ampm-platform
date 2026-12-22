import { useEffect, useState } from "react";
import { useIsFocused } from "expo-router";

/**
 * Takes a page's next step once what it was waiting for is done: a request sent, a form saved. Whoever
 * has gone to another page meanwhile stays there (in a browser the menu keeps the page it leaves), and
 * the step is taken when they come back to this one.
 *
 *   const moveOn = useMoveOn();
 *   save.mutate(body, { onSuccess: () => moveOn(() => router.back()) });
 */
export function useMoveOn(): (step: () => void) => void {
  const isShowing = useIsFocused();
  const [next, setNext] = useState<{ readonly take: () => void } | null>(null);
  useEffect(() => {
    if (!isShowing || !next) return;
    setNext(null);
    next.take();
  }, [isShowing, next]);
  return (take) => setNext({ take });
}
