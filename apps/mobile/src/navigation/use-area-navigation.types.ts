import type { Href } from "expo-router";

/** What both platforms' `useAreaNavigation` gives. */
export interface AreaNavigation {
  /** Opens an area's top-level screen, or a page of it, from a tab, the menu or the top navigation. */
  readonly open: (href: Href) => void;
}
