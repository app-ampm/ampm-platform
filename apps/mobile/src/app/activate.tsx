import { useLocalSearchParams } from "expo-router";

import { ActivateScreen } from "@/features/auth/activate-screen";
import { AmpmActivateScreen } from "@/features/auth/ampm-activate-screen";
import { useLinkToken } from "@/features/auth/use-link-token";
import { env } from "@/lib/env";

/** `/activate#token=…` (`?token=…` before D-232), the link in the invitation email. Reachable signed out (no session gate). */
export default function ActivateRoute() {
  const token = useLinkToken(useLocalSearchParams<{ token?: string | string[] }>().token);
  // AMPM's own sign-in sets the password and the authenticator here (D-142); the dev provider redeems
  // the link for a local token instead.
  return env.EXPO_PUBLIC_IDENTITY_PROVIDER === "ampm" ? (
    <AmpmActivateScreen inviteToken={token} />
  ) : (
    <ActivateScreen inviteToken={token} />
  );
}
