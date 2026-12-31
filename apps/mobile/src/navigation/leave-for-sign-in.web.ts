import type { Href, useRouter } from "expo-router";

import { letGoOfHeldPages } from "./held-pages";

/**
 * To sign-in with no page left under it. In a browser the menu keeps the pages it leaves
 * (use-area-navigation.web.ts), and what a person had open must not stay loaded for whoever uses the
 * computer next.
 */
export function leaveForSignIn(
  router: ReturnType<typeof useRouter>,
  signIn: Href = "/sign-in",
): void {
  letGoOfHeldPages();
  if (router.canDismiss()) router.dismissAll();
  router.replace(signIn);
}
