import type { Href, useRouter } from "expo-router";

import { letGoOfHeldPages } from "./held-pages";

/**
 * To sign-in, in place of the page that showed: `signIn` is its address, with the page to go back to where there is one
 * (`signInAndReturn`). The browser clears more (leave-for-sign-in.web.ts).
 */
export function leaveForSignIn(
  router: ReturnType<typeof useRouter>,
  signIn: Href = "/sign-in",
): void {
  letGoOfHeldPages();
  router.replace(signIn);
}
