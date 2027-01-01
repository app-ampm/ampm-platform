import type { ReactNode } from "react";

import { useTeamRequest } from "@ampm/api-client";
import type { StaffClientRequestDetail } from "@ampm/core";
import { QueryErrorState, Screen, ScreenHeader, Skeleton, Stack } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { StatusMark } from "@/components/status-mark";
import { KeepState } from "@/lib/kept-state";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { REQUEST_NOT_FOUND, TEAM_REQUESTS, teamRequestChip } from "./queue.format";
import { RequestCost } from "./request-cost";
import { RequestFacts } from "./request-facts";
import { RequestTalk } from "./request-talk";

const BACK_LABEL = "Requests";

/** Where it stands and the talk at the left, what a yes would mean and the facts at the right; one column on a phone. */
function Parts({ request }: { readonly request: StaffClientRequestDetail }) {
  return (
    <PageColumns
      look="close"
      ratio={1.8}
      main={
        <Stack gap={5} testID="request-talk">
          <StatusMark {...teamRequestChip(request.status)} testID="request-status" />
          <RequestTalk request={request} />
        </Stack>
      }
      side={
        <>
          <RequestCost request={request} />
          <RequestFacts request={request} />
        </>
      }
    />
  );
}

function RequestLoading() {
  return (
    <Stack gap={4.5} testID="request-loading">
      <Skeleton className="h-72 w-full rounded-md" />
      <Skeleton className="h-40 w-full rounded-md" />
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
