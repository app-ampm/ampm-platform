import type { Href } from "expo-router";
import type { ReactNode } from "react";

import { useWedding } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import { QueryErrorState, Screen, ScreenHeader, Skeleton, Stack } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { WeddingHead } from "./wedding-head";
import type { WeddingSection } from "./wedding-here";

/** What stands in for a page like this while it loads. */
export function PartLoading({ testID }: { readonly testID: string }) {
  return (
    <Stack gap={4.5} testID={testID}>
      <Skeleton className="h-56 w-full" />
      <Skeleton className="h-36 w-full" />
    </Stack>
  );
}

export interface WeddingPartScreenProps {
  readonly projectId: string;
  /** The wedding's page it is opened from. */
  readonly section: WeddingSection;
  /** What the page is of, until its own name is known: "Contract". */
  readonly title: string;
  readonly home: Href;
  readonly backLabel: string;
  readonly signIn: string;
  readonly notFound: { readonly title: string; readonly description: string };
  readonly tabBar?: ReactNode;
  readonly testID: string;
  /** Whether what it holds draws its own `WeddingHead`, once it knows the name of the thing. */
  readonly hasOwnHead?: boolean | undefined;
  readonly children: (wedding: WeddingProjectStaffView) => ReactNode;
}

/**
 * The page of one thing of a wedding, a contract or a payment, that is opened from one of its pages: its name, whose
 * wedding it is and the way back over what it holds. A wedding that is not this person's, or that does not exist, reads
 * as the thing not being there.
 *
 *   <WeddingPartScreen projectId={projectId} section="contracts" title="Contract" home={home} …>
 *     {(wedding) => <ContractBody wedding={wedding} contractId={contractId} />}
 *   </WeddingPartScreen>
 */
export function WeddingPartScreen(props: WeddingPartScreenProps) {
  const { projectId, section, title, home, backLabel, signIn, notFound } = props;
  const { tabBar, testID, children, hasOwnHead = false } = props;
  const wedding = useWedding(projectId);
  const goToSignIn = useGoToSignIn();
  const onBack = useBackTo(home);
  if (wedding.data) {
    return (
      <Screen width="wide" tabBar={tabBar} testID={testID}>
        {hasOwnHead ? null : (
          <WeddingHead wedding={wedding.data} section={section} record={title} />
        )}
        {children(wedding.data)}
      </Screen>
    );
  }
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<ScreenHeader title={title} onBack={onBack} backLabel={backLabel} />}
      testID={testID}
    >
      {wedding.isPending ? <PartLoading testID={`${testID}-loading`} /> : null}
      {wedding.isError ? (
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
