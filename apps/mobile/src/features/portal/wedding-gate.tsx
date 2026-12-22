import type { ReactNode } from "react";

import { hasOwnWedding, hasSampleWedding, useClientWeddings, useMe } from "@ampm/api-client";
import type { ClientWeddingView } from "@ampm/core";
import { QueryErrorState, Screen, ScreenHeader } from "@ampm/ui";

import { OwnWeddingLoading } from "@/features/own-weddings/own-wedding-loading";
import { useGoToSignIn } from "@/navigation/sign-in";

import { LockedWedding } from "./locked-wedding";

export interface WeddingGateProps {
  readonly tabBar?: ReactNode;
  /** Heads the page when it can't be read. */
  readonly title?: string | undefined;
  /** The page, for someone with a wedding to read; never called with none. */
  readonly children: (weddings: readonly ClientWeddingView[]) => ReactNode;
}

/**
 * In front of every page of a wedding: the page for someone on one, what the tab becomes for someone on none.
 * `/me` and their weddings say which, so nobody whose wedding is under way is shown the locked page while
 * they load or when they don't.
 *
 *   <WeddingGate tabBar={tabBar}>{(weddings) => <OwnWeddingScreen weddings={weddings} … />}</WeddingGate>
 */
export function WeddingGate({ tabBar, title = "Your wedding", children }: WeddingGateProps) {
  const me = useMe();
  const weddings = useClientWeddings();
  const goToSignIn = useGoToSignIn();
  const mayHaveOne = hasOwnWedding(me.data) || hasSampleWedding(me.data);
  const failed = me.isError ? me : mayHaveOne && weddings.isError ? weddings : null;
  if (failed) {
    return (
      <Screen width="wide" tabBar={tabBar} header={<ScreenHeader title={title} />}>
        <QueryErrorState
          error={failed.error}
          onRetry={() => void failed.refetch()}
          onSignIn={goToSignIn}
        />
      </Screen>
    );
  }
  if (me.isPending || (mayHaveOne && weddings.isPending)) {
    return (
      <Screen width="split" tabBar={tabBar}>
        <OwnWeddingLoading />
      </Screen>
    );
  }
  const items = weddings.data?.items ?? [];
  if (!mayHaveOne || items.length === 0) return <LockedWedding tabBar={tabBar} />;
  return children(items);
}
