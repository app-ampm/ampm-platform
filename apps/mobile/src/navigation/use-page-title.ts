import { useSegments } from "expo-router";
import { useEffect } from "react";

import { pageTitle } from "./page-names";

/**
 * Names the browser's tab after the page that shows, so tabs, the history and a screen reader tell one
 * page from another (WCAG 2.4.2). For the web's stack only: a phone has no such title.
 *
 *   usePageTitle();
 */
export function usePageTitle(): void {
  const title = pageTitle(useSegments());
  useEffect(() => {
    document.title = title;
  }, [title]);
}
