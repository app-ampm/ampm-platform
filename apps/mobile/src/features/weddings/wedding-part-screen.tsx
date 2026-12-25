import type { Href } from "expo-router";
import type { ReactNode } from "react";

import { useWedding } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import { QueryErrorState, Screen, ScreenHeader, Skeleton, Stack, useLayoutAt } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { WideWeddingFrame } from "./wedding-frame";
import type { WeddingSection } from "./wedding-here";

/** What stands in for a page like this while it loads. */
export function PartLoading({ testID }: { readonly testID: string }) {
  return (
    <Stack gap={4.5} testID={testID}>
      <Skeleton className="h-56 w-full rounded-3xl" />
      <Skeleton className="h-36 w-full rounded-3xl" />
    </Stack>
  );
}

export interface WeddingPartScreenProps {
  readonly projectId: string;
  /** The tab it belongs to, which stays the one that is on. */
  readonly section: WeddingSection;
  /** The page's name until the wedding's is known. */
  readonly title: string;
  readonly home: Href;
  readonly backLabel: string;
  readonly signIn: string;
  readonly notFound: { readonly title: string; readonly description: string };
  readonly tabBar?: ReactNode;
  readonly testID: string;
  readonly children: (wedding: WeddingProjectStaffView) => ReactNode;
}

/**
 * The page of one thing of a wedding, a contract or a payment, that is opened from one of its tabs. From 768 up
 * it keeps the wedding's own head and tabs; a phone names the wedding over it. A wedding that is not this
 * person's, or that does not exist, reads as the thing not being there.
 *
 *   <WeddingPartScreen projectId={projectId} section="contracts" title="Contract" home={home} …>
 *     {(wedding) => <ContractBody wedding={wedding} contractId={contractId} />}
 *   </WeddingPartScreen>
 */
export function WeddingPartScreen(props: WeddingPartScreenProps) {
  const { projectId, section, title, home, backLabel, signIn, notFound } = props;
  const { tabBar, testID, children } = props;
  const wedding = useWedding(projectId);
  const isWide = useLayoutAt("md");
  const goToSignIn = useGoToSignIn();
  const onBack = useBackTo(home);
  if (wedding.data && isWide) {
    const frame = { wedding: wedding.data, section, tabBar, onBack, backLabel, testID };
    return <WideWeddingFrame {...frame}>{children(wedding.data)}</WideWeddingFrame>;
  }
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader title={wedding.data?.name ?? title} onBack={onBack} backLabel={backLabel} />
      }
      testID={testID}
    >
      {wedding.data ? children(wedding.data) : null}
      {wedding.isPending ? <PartLoading testID={`${testID}-loading`} /> : null}
      {wedding.isError && !wedding.data ? (
        <QueryErrorState
          error={wedding.error}
          onRetry={() => void wedding.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: signIn }}
          notFound={notFound}
        />
      ) : null}
    </Screen>
  );
}
