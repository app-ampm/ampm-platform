import { createContext, useContext, useEffectEvent, useLayoutEffect, useState } from "react";

import { useWindowOver, useWindowsOver } from "./window-stack";

export interface SheetPage {
  /** Whether it is the page that shows: false once another lies over it. */
  readonly isInFront: boolean;
  /** Brings the page back in front, from under the pages that came to lie over it. */
  readonly onReturn: () => void;
}

/**
 * The page a sheet is part of. The app gives it, since navigation is its own; without one a sheet takes
 * no notice of pages.
 *
 *   <SheetPageContext value={{ isInFront, onReturn }}>{screen}</SheetPageContext>
 */
export const SheetPageContext = createContext<SheetPage | null>(null);

/**
 * Which page shows, for what is part of none and may open over any, the menu say: another value is
 * another page. The same page at another address (a filter put in it) keeps its value.
 *
 *   <PageInFrontContext value={routeKey}>{app}</PageInFrontContext>
 */
export const PageInFrontContext = createContext<string | null>(null);

/** Whether a window lies over a page that is not its own, and the way back to the one it was opened on. */
function useCovered(open: boolean) {
  const page = useContext(SheetPageContext);
  const inFront = useContext(PageInFrontContext);
  const [openedOver, setOpenedOver] = useState<string | null>(null);
  if (open && openedOver === null && inFront !== null) setOpenedOver(inFront);
  if (!open && openedOver !== null) setOpenedOver(null);
  if (page) return { isBehind: !page.isInFront, goBack: page.onReturn };
  return {
    isBehind: openedOver !== null && openedOver !== inFront,
    // Part of no page: it stays, over the one that shows now.
    goBack: () => setOpenedOver(inFront),
  };
}

export interface PageWatch {
  readonly open: boolean;
  /** Another page came in front while the window was open: close it, or ask. */
  readonly onCovered: () => void;
  /** It asks something over the other page, and so stays in sight. */
  readonly isAsking?: boolean | undefined;
  /** Its own page is in front again. */
  readonly onBack?: (() => void) | undefined;
}

/**
 * For a window of its own above the app's, which a `Modal` is: a page that a link or a notification opens
 * comes in front under it, and would be hidden by it. `isAway` once that happened; one that opens on a
 * page behind is away from the start, and shows when its page does. With windows over it, it waits for
 * them: they go one by one, and what was typed in the upper one is asked about before the lower one goes.
 *
 *   const { isShown, onDismiss, onWindowOver } = useSheetPage({ open, onCovered: onClose });
 *   <Modal visible={isShown} onDismiss={onDismiss} onRequestClose={onClose}>
 *     <WindowStackContext value={onWindowOver}>…</WindowStackContext>
 *   </Modal>
 */
export function useSheetPage({ open, onCovered, isAsking = false, onBack }: PageWatch) {
  const { isBehind, goBack } = useCovered(open);
  const { hasWindowOver, onWindowOver } = useWindowsOver();
  const isCovered = isBehind && !hasWindowOver;
  const [isAway, setIsAway] = useState(isBehind);
  const settle = useEffectEvent(() => {
    if (isCovered === isAway) return;
    if (open) (isCovered ? onCovered : onBack)?.();
    setIsAway(isCovered);
  });
  // Not while drawing: a window drawn closed for a moment would drop what is typed in it before it asks.
  useLayoutEffect(() => settle(), [isCovered]);
  const isShown = open && (isAsking || !isAway);
  return { isShown, isAway, goBack, onWindowOver, ...useWindowOver(isShown) };
}
