import { usePathname } from "expo-router";

import { useIsSignedIn } from "@/lib/session";

import { PushRegistration } from "./push-registration";
import { useOpenTappedPush } from "./use-open-tapped-push";

/**
 * Where nobody is in the app yet, or it is still deciding which screen they land on: a screen opened
 * here would be undone, and a session the API has ended would only be refused again.
 */
const ENTRY_ROUTES: readonly string[] = ["/", "/sign-in"];

function SignedInPush() {
  useOpenTappedPush();
  return <PushRegistration />;
}

/**
 * The app's push notifications (W8 slice 8c-2, D-246), mounted once beside the navigator, inside the
 * consent gate: registers the phone and opens the push a person tapped. It starts once they are signed
 * in and past the entry route, so a push tapped after the session ran out waits on the phone and opens
 * when they are back in, with their home behind it. Draws nothing.
 *
 *   <AppStack />
 *   <PushHost />
 */
export function PushHost() {
  const hasSession = useIsSignedIn();
  const pathname = usePathname();
  return hasSession && !ENTRY_ROUTES.includes(pathname) ? <SignedInPush /> : null;
}
