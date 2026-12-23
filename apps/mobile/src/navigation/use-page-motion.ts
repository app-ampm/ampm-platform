import { useRootNavigationState, type NavigationState } from "expo-router";
import { useCallback, useState } from "react";

import { motionMs } from "@ampm/tokens";
import { useReducedMotion } from "@ampm/ui";

/** The pages that are open, and how each came. */
export interface Arrivals {
  /** Their routes' keys, from the bottom of the stack up. */
  readonly pages: readonly string[];
  /** Those that took another page's place instead of opening over it. */
  readonly inPlace: ReadonlySet<string>;
}

export const NO_ARRIVALS: Arrivals = { pages: [], inPlace: new Set() };

/**
 * The arrivals once `pages` are the open ones. A new page that stands where another stood took its place;
 * one that stands past them all opened over the last.
 */
export function arrivalsAfter(before: Arrivals, pages: readonly string[]): Arrivals {
  const cameInPlace = (page: string, position: number) =>
    before.pages.includes(page) ? before.inPlace.has(page) : position < before.pages.length;
  return { pages, inPlace: new Set(pages.filter(cameInPlace)) };
}

/** The open pages of the app's one stack, which is the root layout's own; not those being prepared. */
function openPages(root: NavigationState): readonly string[] {
  const stack = root.routes[root.index]?.state;
  if (!stack) return [];
  const last = stack.index ?? stack.routes.length - 1;
  return stack.routes.slice(0, last + 1).flatMap(({ key }) => (key === undefined ? [] : [key]));
}

const isSame = (one: readonly string[], other: readonly string[]) =>
  one.length === other.length && one.every((page, position) => page === other[position]);

const STILL = { animation: "none" } as const;
/** The platform's own: the page slides in from the side, and back out under a finger. */
const OVER = { animation: "default" } as const;
const IN_PLACE = { animation: "fade", animationDuration: motionMs.base } as const;

/**
 * How a page of the phone's stack comes and goes. A page that opens over another slides in from the side
 * and back out. One that takes another's place (a tab, the menu, a swap) crosses over to it where it
 * stands: they lie side by side, so nothing slides. With Reduce Motion on, both jump.
 *
 *   const motionOf = usePageMotion();
 *   <Stack screenOptions={({ route }) => motionOf(route.key)} />
 */
export function usePageMotion() {
  const reducedMotion = useReducedMotion();
  const pages = openPages(useRootNavigationState());
  const [arrivals, setArrivals] = useState(() => arrivalsAfter(NO_ARRIVALS, pages));
  // While drawing, so the stack below has the answer in the same pass as the page it is about.
  if (!isSame(arrivals.pages, pages)) setArrivals(arrivalsAfter(arrivals, pages));
  const { inPlace } = arrivals;
  return useCallback(
    (page: string | undefined) => {
      if (reducedMotion) return STILL;
      return page !== undefined && inPlace.has(page) ? IN_PLACE : OVER;
    },
    [reducedMotion, inPlace],
  );
}
