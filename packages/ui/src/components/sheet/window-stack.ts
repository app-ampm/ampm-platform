import { createContext, useContext, useLayoutEffect, useRef, useState } from "react";
import { Platform } from "react-native";

/** Tells a window that another one opened over it. What it gives back is called once that one is gone. */
type OnWindowOver = () => () => void;

/**
 * What a window gives to those drawn in it, which open over it: a picker over its form.
 *
 *   <WindowStackContext value={onWindowOver}>{content}</WindowStackContext>
 */
export const WindowStackContext = createContext<OnWindowOver | null>(null);

/** Longer than a window takes to slide away. */
const SURELY_GONE_MS = 1000;

/** Whether another window stands over this one. */
export function useWindowsOver() {
  const [count, setCount] = useState(0);
  const [onWindowOver] = useState<OnWindowOver>(() => () => {
    let isThere = true;
    setCount((before) => before + 1);
    return () => {
      if (!isThere) return;
      isThere = false;
      setCount((before) => before - 1);
    };
  });
  return { hasWindowOver: count > 0, onWindowOver };
}

/**
 * Lets the window under this one, if there is one, know that it is there, and when it is gone. On iOS that
 * is after it slid away: an iPhone takes away one window at a time, and a lower one told to go meanwhile
 * stays for good, unseen, over a page that then takes no touch. `onDismiss` says so, and the time where
 * the component went with its window, which iOS tells nobody.
 */
export function useWindowOver(isShown: boolean) {
  const onWindowOver = useContext(WindowStackContext);
  const isGone = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    if (!isShown || !onWindowOver) return undefined;
    const goes = onWindowOver();
    return () => {
      if (Platform.OS !== "ios") return goes();
      isGone.current = goes;
      setTimeout(goes, SURELY_GONE_MS);
    };
  }, [isShown, onWindowOver]);
  return { onDismiss: () => isGone.current?.() };
}
