import type { Href } from "expo-router";

import type { PageLink } from "@ampm/ui";

/** What both platforms' `useAreaNavigation` gives. */
export interface AreaNavigation {
  /** Opens an area's top-level screen, or a page of it, from a tab, the menu or the top navigation. */
  readonly open: (href: Href) => void;
  /** The same press for a card or a button, with the page's address beside it (`usePageLink`). */
  readonly link: (href: Href) => PageLink;
}
