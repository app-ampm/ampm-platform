import { useRootNavigationState } from "expo-router";
import { findFocusedRoute } from "expo-router/react-navigation";
import type { ReactNode } from "react";

import { PageInFrontContext } from "@ampm/ui";

/**
 * Tells what is part of no page which one shows, so that the menu opened over one page goes when a link
 * opens another. A page is its route in the stack: another filter in its address is the same page. The
 * root layout has it round everything that can open a sheet; the pages' own sheets have `PageSheets`.
 *
 *   <PageInFront><AppStack /></PageInFront>
 */
export function PageInFront({ children }: { readonly children: ReactNode }) {
  const route = findFocusedRoute(useRootNavigationState());
  return <PageInFrontContext value={route?.key ?? null}>{children}</PageInFrontContext>;
}
