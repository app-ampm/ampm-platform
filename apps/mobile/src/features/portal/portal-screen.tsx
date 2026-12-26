import type { ReactNode } from "react";

import { hasOwnWedding, useClientWeddings, useMe } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";
import { QueryErrorState, Screen, ScreenHeader } from "@ampm/ui";

import { DemoHome } from "@/features/demo/demo-home";
import { useGoToSignIn } from "@/navigation/sign-in";
import { SignOutButton } from "@/navigation/sign-out-button";

import { ActivationView } from "./activation-view";
import { PortalLoading } from "./portal-loading";
import { isDiscoveryActive } from "./portal.format";
import { SubscriberHome } from "./subscriber-home";
import { WeddingHome } from "./wedding-home";

export interface PortalScreenProps {
  /** The app's tab bar (the route passes it); Screen floats it over the content. */
  readonly tabBar?: ReactNode;
  /** Which of their weddings the address names, for a client on more than one. */
  readonly weddingId?: string | undefined;
}

interface HomeProps extends PortalScreenProps {
  readonly me: MeResponse;
}

/** The home of a client AMPM plans no wedding for: finding the hotel, or the plan that opens it. */
function HotelHome({ me, tabBar }: HomeProps) {
  return isDiscoveryActive(me) ? (
    <SubscriberHome me={me} tabBar={tabBar} />
  ) : (
    <ActivationView me={me} tabBar={tabBar} />
  );
}

/** The wedding's own home, once their weddings are read; the hotels' for one taken off theirs since. */
function OwnWeddingHome({ me, weddingId, tabBar }: HomeProps) {
  const weddings = useClientWeddings();
  const goToSignIn = useGoToSignIn();
  if (weddings.isPending) {
    return (
      <Screen width="wide" tabBar={tabBar}>
        <PortalLoading />
      </Screen>
    );
  }
  if (weddings.isError) {
    return (
      <Screen width="wide" tabBar={tabBar} header={<ScreenHeader title="Your wedding" />}>
        <QueryErrorState
          error={weddings.error}
          onRetry={() => void weddings.refetch()}
          onSignIn={goToSignIn}
        />
      </Screen>
    );
  }
  const [first, ...others] = weddings.data.items;
  if (!first) return <HotelHome me={me} tabBar={tabBar} />;
  return <WeddingHome {...{ me, weddingId, tabBar }} weddings={[first, ...others]} />;
}

/**
 * The client portal home, `/portal`. A demo prospect gets the demo home (DM-01), and a client whose wedding
 * AMPM plans gets the wedding's (CP-20, D-315), whatever their plan. Otherwise, until the subscription
 * reaches every hotel it is the activation and payment page (CP-11, D2); then it is the subscriber home
 * (CP-01, D4 and P2). `/me` decides which, so it loads, fails (offline, signed out, error) and retries
 * before any page shows. While any other failure keeps `/me` unread, sign-out stays in reach under the
 * error: the navigation has no person to show.
 */
export function PortalScreen({ tabBar, weddingId }: PortalScreenProps) {
  const me = useMe();
  const goToSignIn = useGoToSignIn();
  if (me.isPending) {
    return (
      <Screen width="wide" tabBar={tabBar}>
        <PortalLoading />
      </Screen>
    );
  }
  if (me.isError) {
    return (
      <Screen width="wide" tabBar={tabBar} header={<ScreenHeader title="Your plan" />}>
        <QueryErrorState
          error={me.error}
          onRetry={() => void me.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: "Sign in to view your plan" }}
          errorFooter={<SignOutButton className="md:self-center" />}
        />
      </Screen>
    );
  }
  // A demo prospect gets DM-01's home: AMPM converts them when they are ready, so no plan page (D-206).
  if (me.data.principal.type === "demo") return <DemoHome me={me.data} tabBar={tabBar} />;
  return hasOwnWedding(me.data) ? (
    <OwnWeddingHome me={me.data} weddingId={weddingId} tabBar={tabBar} />
  ) : (
    <HotelHome me={me.data} tabBar={tabBar} />
  );
}
