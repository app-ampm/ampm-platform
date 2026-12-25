import type { ReactNode } from "react";

import { useGuestHelpItem } from "@ampm/api-client";
import { QueryErrorState, Screen, ScreenHeader, Skeleton } from "@ampm/ui";

import { KeepState } from "@/lib/kept-state";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { guestHelpHref, HELP_NOT_FOUND } from "./guest-help.format";
import { HelpBeside } from "./help-beside";

export interface GuestHelpItemScreenProps {
  readonly projectId: string;
  readonly helpId: string;
  readonly tabBar?: ReactNode;
}

/**
 * One guest who needs help, on a page of its own: where the list opens it on a phone and a tablet (TW-57, D-370).
 *
 *   <GuestHelpItemScreen projectId={projectId} helpId={helpId} tabBar={<AppTabBar />} />
 */
export function GuestHelpItemScreen({ projectId, helpId, tabBar }: GuestHelpItemScreenProps) {
  const item = useGuestHelpItem(projectId, helpId);
  const back = useBackTo(guestHelpHref(projectId));
  const goToSignIn = useGoToSignIn();
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          title={item.data?.name ?? "Guest help"}
          onBack={back}
          backLabel="Back to guest help"
        />
      }
      testID="guest-help-item"
    >
      {item.data ? (
        <KeepState>
          <HelpBeside projectId={projectId} item={item.data} />
        </KeepState>
      ) : item.isError ? (
        <QueryErrorState
          error={item.error}
          onRetry={() => void item.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: "Sign in to view this request" }}
          notFound={HELP_NOT_FOUND}
        />
      ) : (
        <Skeleton className="h-96 w-full rounded-3xl" testID="help-loading" />
      )}
    </Screen>
  );
}
