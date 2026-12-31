import { useRootNavigationState, useUnstableGlobalHref } from "expo-router";
import { findFocusedRoute } from "expo-router/react-navigation";
import { useEffect, type ReactNode } from "react";

import { PageInFrontContext } from "@ampm/ui";

import { noteAddress } from "./return-address";

/**
 * Tells what is part of no page which one shows, so that the menu opened over one page goes when a link
 * opens another. A page is its route in the stack: another filter in its address is the same page. The
 * root layout has it round everything that can open a sheet; the pages' own sheets have `PageSheets`. It notes the
 * page's address too, for sign-in to come back to (`signInAndReturn`).
 *
 *   <PageInFront><AppStack /></PageInFront>
 */
export function PageInFront({ children }: { readonly children: ReactNode }) {
  const route = findFocusedRoute(useRootNavigationState());
  const address = useUnstableGlobalHref();
  useEffect(() => noteAddress(address), [address]);
  return <PageInFrontContext value={route?.key ?? null}>{children}</PageInFrontContext>;
}
