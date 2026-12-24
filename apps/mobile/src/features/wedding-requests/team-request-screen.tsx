import type { ReactNode } from "react";

import { useTeamRequest } from "@ampm/api-client";
import type { StaffClientRequestDetail } from "@ampm/core";
import {
  Columns,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  useLayoutAt,
} from "@ampm/ui";

import { Panel } from "@/components/panel";
import { KeepState } from "@/lib/kept-state";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { REQUEST_NOT_FOUND, TEAM_REQUESTS } from "./queue.format";
import { RequestAnswer } from "./request-answer";
import { RequestNotes } from "./request-notes";
import { RequestSaid } from "./request-said";
import { RequestStanding } from "./request-standing";

const BACK_LABEL = "Back to the requests";

/** The talk at the left, where it stands and the team's notes at the right; one column on a phone. */
function Parts({ request }: { readonly request: StaffClientRequestDetail }) {
  const isWide = useLayoutAt("lg");
  const talk = (
    <Panel title="What they asked" testID="request-talk">
      <Stack gap={4.5}>
        <RequestSaid request={request} />
        <RequestAnswer request={request} />
      </Stack>
    </Panel>
  );
  const standing = (
    <Stack gap={4.5}>
      <Panel title="Where it stands" testID="request-standing">
        <RequestStanding request={request} />
      </Panel>
      <RequestNotes requestId={request.id} />
    </Stack>
  );
  if (!isWide) {
    return (
      <Stack gap={4.5}>
        {talk}
        {standing}
      </Stack>
    );
  }
  return (
    <Columns ratios={[3, 2]} gap={4.5} align="start">
      {talk}
      {standing}
    </Columns>
  );
}

function RequestLoading() {
  return (
    <Stack gap={4.5} testID="request-loading">
      <Skeleton className="h-72 w-full rounded-3xl" />
      <Skeleton className="h-40 w-full rounded-3xl" />
    </Stack>
  );
}

export interface TeamRequestScreenProps {
  readonly requestId: string;
  readonly tabBar?: ReactNode;
}

/**
 * One thing a family asked, for the team (TW-42): what they wrote and what was said since, the answer, who has
 * it, and the team's own notes. At `/weddings/requests/[requestId]`, where every notice about one leads.
 *
 *   <TeamRequestScreen requestId={requestId} tabBar={<AppTabBar />} />
 */
export function TeamRequestScreen({ requestId, tabBar }: TeamRequestScreenProps) {
  const request = useTeamRequest(requestId);
  const back = useBackTo(TEAM_REQUESTS);
  const goToSignIn = useGoToSignIn();
  const shown = request.data;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          title={shown?.title ?? "Request"}
          subtitle={shown ? `Request ${shown.number}, ${shown.wedding.name}` : undefined}
          onBack={back}
          backLabel={BACK_LABEL}
        />
      }
      testID="team-request"
    >
      {shown ? (
        <KeepState>
          <Parts request={shown} />
        </KeepState>
      ) : request.isError ? (
        <QueryErrorState
          error={request.error}
          onRetry={() => void request.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: "Sign in to view this request" }}
          notFound={REQUEST_NOT_FOUND}
        />
      ) : (
        <RequestLoading />
      )}
    </Screen>
  );
}
