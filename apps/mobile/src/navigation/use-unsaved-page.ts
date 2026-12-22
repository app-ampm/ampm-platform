import { useContext, useEffect, useState } from "react";
import { usePreventRemove, useRouter } from "expo-router";

import { holdPage } from "./held-pages";
import { StayDrawnContext } from "./kept-screen";
import { useMoveOn } from "./use-move-on";

export interface UnsavedPage {
  /** Whether the page asks, for `UnsavedSheet`. */
  readonly isAsking: boolean;
  readonly onStay: () => void;
  readonly onLeave: () => void;
  /** The step on from a save: it asks nothing, and waits until the page shows (`useMoveOn`). */
  readonly moveOn: (step: () => void) => void;
}

/** What the browser's Back and Forward are to the router: the pages as they stood at that address. */
const BROWSER_STEP = "RESET";

/** Notes a held page for a sign-out, and keeps it drawn however many pages come to lie over it. */
function useHeld(isHeld: boolean, ask: (leave: () => void) => void, letGo: () => void): void {
  const stayDrawn = useContext(StayDrawnContext);
  useEffect(() => {
    if (!isHeld) return undefined;
    stayDrawn?.(true);
    const forget = holdPage({ ask, letGo });
    return () => {
      forget();
      stayDrawn?.(false);
    };
  }, [isHeld, ask, letGo, stayDrawn]);
}

/**
 * Keeps a page while something on it is not saved. Its arrow, the browser's Back, a phone's swipe and a
 * sign-out each ask first; closing the tab or loading it again has the browser ask. In a browser the
 * menu only lays another page over it, and its words wait underneath.
 *
 *   const page = useUnsavedPage(form.isChanged);
 *   save.mutate(body, { onSuccess: () => page.moveOn(() => router.back()) });
 *   return <Screen>…<UnsavedSheet {...page} /></Screen>;
 */
export function useUnsavedPage(hasChanges: boolean): UnsavedPage {
  const router = useRouter();
  const moveOn = useMoveOn();
  const [step, setStep] = useState<{ readonly take: () => void } | null>(null);
  const [isLetGo, setIsLetGo] = useState(false);
  if (isLetGo && !hasChanges) setIsLetGo(false);
  const isHeld = hasChanges && !isLetGo;
  const ask = (take: () => void): void => setStep({ take });
  const release = usePreventRemove(isHeld, ({ data, repeat }) =>
    // Repeated, a step of the browser's would write the last page over this one's address: Back would
    // then need a second press. A step back of the app's own moves the browser with it.
    ask(data.action.type === BROWSER_STEP && router.canGoBack() ? () => router.back() : repeat),
  );
  const letGo = (): void => {
    setIsLetGo(true);
    release();
  };
  useHeld(isHeld, ask, letGo);
  return {
    isAsking: step !== null,
    onStay: () => setStep(null),
    onLeave: () => {
      setStep(null);
      letGo();
      step?.take();
    },
    moveOn: (next) => {
      letGo();
      moveOn(next);
    },
  };
}
