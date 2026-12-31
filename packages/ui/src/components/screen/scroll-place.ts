import { createContext, type RefObject } from "react";
import type { ScrollViewInstance } from "react-native";

/** What scrolls the page, and how much stands over the top of it: a phone's clock. */
export interface ScrollPlace {
  readonly scroll: RefObject<ScrollViewInstance | null>;
  readonly above: number;
}

/** From a `Screen` that scrolls to `useScrollToPart`, which only the pages with links to their parts load. */
export const ScrollPlaceContext = createContext<ScrollPlace | null>(null);
