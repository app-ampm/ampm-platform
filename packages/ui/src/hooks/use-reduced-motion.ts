import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/** What the system said last: a phone answers later, so whatever is drawn after the first answer starts right. */
let lastKnown = false;

/** The answer for the first drawing. A browser has it at once. */
function reducedNow(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return lastKnown;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * True when the person asked the system to reduce motion; animations then jump to their end state. It is right from the
 * first drawing: a pop-up that starts to move and is told to stop halfway never says that it is open, and so never
 * takes the keyboard's focus.
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(reducedNow);
  useEffect(() => {
    let active = true;
    const tell = (value: boolean): void => {
      lastKnown = value;
      setReduced(value);
    };
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (active) tell(value);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", tell);
    return () => {
      active = false;
      // react-native-web returns no subscription where the browser has no matchMedia.
      subscription?.remove();
    };
  }, []);
  return reduced;
}
