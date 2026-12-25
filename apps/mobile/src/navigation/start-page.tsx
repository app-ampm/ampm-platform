import { Redirect, type Href } from "expo-router";

import { isUnanswered, useMe } from "@ampm/api-client";
import { QueryErrorState, Screen } from "@ampm/ui";

import { StartLoading } from "@/components/start-loading";
import { useIsSignedIn } from "@/lib/session";

import { SignOutButton } from "./sign-out-button";
import { STAFF_HOME } from "./staff-routes";

/** On to a page. The wait stays on screen until that page is: a browser's opening picture goes with it. */
function GoTo({ href }: { readonly href: Href }) {
  return (
    <>
      <StartLoading />
      <Redirect href={href} />
    </>
  );
}

/** Reads `/me` (always, once signed in) and goes on by principal type and roles. */
function SignedInStart() {
  const me = useMe();
  if (me.isPending) return <StartLoading />;
  if (!me.isError) {
    return <GoTo href={me.data.principal.type === "staff" ? STAFF_HOME : "/portal"} />;
  }
  if (!isUnanswered(me.error)) return <GoTo href="/sign-in" />;
  return (
    <Screen width="wide">
      <QueryErrorState
        error={me.error}
        onRetry={() => void me.refetch()}
        errorFooter={<SignOutButton className="md:self-center" />}
      />
    </Screen>
  );
}

/**
 * Where the app opens: staff go on to their dashboard (TW-01, D-233), clients to the portal, and anyone
 * signed out to the sign-in page. Without a signal it says so and goes on once there is one: a person who
 * is signed in is never asked to sign in for want of a connection.
 */
export function StartPage() {
  return useIsSignedIn() ? <SignedInStart /> : <GoTo href="/sign-in" />;
}
