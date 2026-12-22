import type { useRouter } from "expo-router";

/** To sign-in, in place of the page that showed. The browser clears more (leave-for-sign-in.web.ts). */
export function leaveForSignIn(router: ReturnType<typeof useRouter>): void {
  router.replace("/sign-in");
}
