import { Redirect } from "expo-router";

import { useMe } from "@ampm/api-client";

import { StartLoading } from "@/components/start-loading";
import { useIsSignedIn } from "@/lib/session";
import { STAFF_HOME } from "@/navigation/staff-areas";

/**
 * Entry: a signed-in visitor is routed by type: staff to their dashboard (TW-01, D-233), clients to the
 * portal.
 */
export default function IndexRoute() {
  const hasSession = useIsSignedIn();
  if (!hasSession) return <Redirect href="/sign-in" />;
  return <AuthedRedirect />;
}

/** Reads `/me` (always, once signed in) and redirects by principal type and roles. */
function AuthedRedirect() {
  const me = useMe();
  if (me.isPending) return <StartLoading />;
  if (me.isError) return <Redirect href="/sign-in" />;
  return <Redirect href={me.data.principal.type === "staff" ? STAFF_HOME : "/portal"} />;
}
