import { useSegments } from "expo-router";
import { useEffect } from "react";

import { pageTitle } from "./page-names";

/**
 * Names the browser's tab after the page that shows, so tabs, the history and a screen reader tell one
 * page from another (WCAG 2.4.2). For the web's stack only: a phone has no such title.
 *
 *   usePageTitle(hasTeamLook(me));
 *
 * @param hasNewMenu Whether the person has the team's new menu, which calls some pages by other names.
 */
export function usePageTitle(hasNewMenu = false): void {
  const title = pageTitle(useSegments(), hasNewMenu);
  useEffect(() => {
    document.title = title;
  }, [title]);
}
