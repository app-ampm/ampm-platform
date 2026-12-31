import { useState, type ReactNode } from "react";

import { useMe, useTeamRequestCounts } from "@ampm/api-client";
import type { StaffClientRequestCounts } from "@ampm/core";
import { EmptyState, QueryErrorState, Screen, ScreenHeader, Stack } from "@ampm/ui";

import { SearchField } from "@/components/search-field";
import { WEDDINGS_OFF } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { queueSentence } from "./queue.format";
import { RequestsLoading, RequestsQueue } from "./requests-queue";
import { useTeamRequestPermissions } from "./use-team-request-permissions";

const TITLE = "Requests";

interface HeaderProps {
  readonly counts: StaffClientRequestCounts | undefined;
  readonly onSearch: (words: string) => void;
}

/** How they stand, and a search over what was asked and whose wedding it is. */
function Header({ counts, onSearch }: HeaderProps) {
  const { isWide } = useWindowClass();
  const isListed = useIsListed(false);
  const back = useBackTo("/weddings");
  return (
    <Stack gap={isWide ? 6 : 4}>
      <ScreenHeader
        title={TITLE}
        subtitle={counts ? queueSentence(counts) : undefined}
        onBack={isWide || isListed ? undefined : back}
        backLabel="Weddings"
      />
      <SearchField label="Search requests" onSearch={onSearch} testID="requests-search" />
    </Stack>
  );
}

function OpenRequests({ tabBar }: TeamRequestsScreenProps) {
  const [search, setSearch] = useState("");
  const counts = useTeamRequestCounts().data;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<Header counts={counts} onSearch={setSearch} />}
      testID="team-requests"
    >
      <RequestsQueue counts={counts} search={search} />
    </Screen>
  );
}

/** Before it is known who asks, or for someone who has no requests. */
function NotOpen() {
  const me = useMe();
  const goToSignIn = useGoToSignIn();
  const { isOff } = useTeamRequestPermissions();
  if (me.isError) {
    return (
      <QueryErrorState
        error={me.error}
        onRetry={() => void me.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see the requests" }}
      />
    );
  }
  if (isOff) return <EmptyState {...WEDDINGS_OFF} testID="requests-off" />;
  if (!me.data) return <RequestsLoading />;
  return <EmptyState icon="lock" title="Requests aren’t part of your role" />;
}

export interface TeamRequestsScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * TW-42 across the weddings: what every family this person looks after asks of AMPM, the longest waiting first.
 * At `/weddings/requests`; one wedding's own are a tab of it (`WeddingRequests`).
 *
 *   <TeamRequestsScreen tabBar={<AppTabBar />} />
 */
export function TeamRequestsScreen({ tabBar }: TeamRequestsScreenProps) {
  const { canOpen } = useTeamRequestPermissions();
  if (canOpen) return <OpenRequests tabBar={tabBar} />;
  return (
    <Screen width="wide" tabBar={tabBar} header={<ScreenHeader title={TITLE} />}>
      <NotOpen />
    </Screen>
  );
}
