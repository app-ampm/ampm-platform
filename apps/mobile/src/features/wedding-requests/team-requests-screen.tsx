import { useState, type ReactNode } from "react";

import { useMe, useTeamRequestCounts } from "@ampm/api-client";
import type { StaffRequestView } from "@ampm/core";
import { EmptyState, QueryErrorState, Screen, ScreenHeader, Stack } from "@ampm/ui";

import { SearchField } from "@/components/search-field";
import { TableLoading } from "@/features/hotels-admin/table-card";
import { WEDDINGS_OFF } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { QueueChips } from "./queue-chips";
import { queueSentence } from "./queue.format";
import { RequestsQueue } from "./requests-queue";
import { useTeamRequestPermissions } from "./use-team-request-permissions";

const TITLE = "Requests";

interface HeaderProps {
  readonly view: StaffRequestView;
  readonly onView: (view: StaffRequestView) => void;
  readonly onSearch: (words: string) => void;
}

/** How they stand, a search over what was asked and whose wedding it is, and the chips. */
function Header({ view, onView, onSearch }: HeaderProps) {
  const { isWide } = useWindowClass();
  const isListed = useIsListed(false);
  const back = useBackTo("/weddings");
  const { takesThemOn } = useTeamRequestPermissions();
  const counts = useTeamRequestCounts().data;
  const subtitle = counts ? queueSentence(counts) : undefined;
  const search = (className: string) => (
    <SearchField
      label="Search requests"
      onSearch={onSearch}
      className={className}
      testID="requests-search"
    />
  );
  return (
    <Stack gap={isWide ? 4.5 : 3.5}>
      {isWide ? (
        <ScreenHeader title={TITLE} subtitle={subtitle} actions={search("w-56 xl:w-80")} />
      ) : (
        <>
          <ScreenHeader
            title={TITLE}
            subtitle={subtitle}
            onBack={isListed ? undefined : back}
            backLabel="Back to weddings"
          />
          {search("w-full")}
        </>
      )}
      <QueueChips {...{ counts, view, onView, takesThemOn }} />
    </Stack>
  );
}

function OpenRequests({ tabBar }: TeamRequestsScreenProps) {
  const [view, setView] = useState<StaffRequestView>("to_answer");
  const [search, setSearch] = useState("");
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<Header view={view} onView={setView} onSearch={setSearch} />}
      testID="team-requests"
    >
      <RequestsQueue view={view} search={search} />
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
  if (!me.data) return <TableLoading testID="requests-loading" />;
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
