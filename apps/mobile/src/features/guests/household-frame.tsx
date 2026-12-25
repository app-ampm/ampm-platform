import type { ReactNode } from "react";
import type { Href } from "expo-router";

import { useHousehold, useMe } from "@ampm/api-client";
import type { Household } from "@ampm/core";
import { EmptyState, QueryErrorState, Screen, ScreenHeader, Skeleton, Stack } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { GUESTS_OFF, HOUSEHOLD_NOT_FOUND } from "./guests.format";
import { useGuestPermissions } from "./use-guest-permissions";

/** The household an address names. */
export interface HouseholdRef {
  readonly projectId: string;
  readonly householdId: string;
}

export interface HouseholdFrameProps extends HouseholdRef {
  /** What kind of page it is, over it until the household is read. */
  readonly title: string;
  /** Where the way back leads when nothing is behind the page. */
  readonly home: Href;
  readonly backLabel: string;
  readonly tabBar?: ReactNode;
  /** The page, once the household and its reader are both known. */
  readonly children: (household: Household) => ReactNode;
}

/**
 * A page about one household until it can be drawn: loading, a failure, one that is not there, or a guest list that is
 * switched off. All read under the page's own title, with the way back.
 *
 *   <HouseholdFrame projectId={id} householdId={home} title="Household" home="/guests" backLabel="Back to the guests">
 *     {(household) => <HouseholdPage household={household} />}
 *   </HouseholdFrame>
 */
export function HouseholdFrame(props: HouseholdFrameProps) {
  const { projectId, householdId, title, home, backLabel, tabBar, children } = props;
  const household = useHousehold(projectId, householdId);
  const isMeKnown = useMe().data !== undefined;
  const { isOff } = useGuestPermissions();
  const back = useBackTo(home);
  const goToSignIn = useGoToSignIn();
  if (household.data && isMeKnown && !isOff) return children(household.data);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<ScreenHeader title={title} onBack={back} backLabel={backLabel} />}
    >
      {isOff ? (
        <EmptyState {...GUESTS_OFF} testID="guests-off" />
      ) : household.isError ? (
        <QueryErrorState
          error={household.error}
          onRetry={() => void household.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: "Sign in to open this household" }}
          notFound={HOUSEHOLD_NOT_FOUND}
        />
      ) : (
        <Stack gap={4.5} testID="household-loading">
          <Skeleton className="h-64 w-full rounded-3xl" />
          <Skeleton className="h-36 w-full rounded-3xl" />
        </Stack>
      )}
    </Screen>
  );
}
