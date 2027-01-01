import { useClientRequest, useClientWedding } from "@ampm/api-client";
import type { ClientRequestDetail } from "@ampm/core";
import {
  NumberedList,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { Panel } from "@/components/panel";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { OwnWeddingTabs } from "@/features/own-weddings/own-wedding-tabs";
import { KeepState } from "@/lib/kept-state";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { RequestThread } from "./request-thread";
import { RequestWithdraw } from "./request-withdraw";
import {
  answererName,
  leadOf,
  requestNumber,
  REQUESTS,
  standingSteps,
  writtenDown,
} from "./requests.format";

interface PageProps {
  readonly request: ClientRequestDetail;
  /** Whoever has it, or whoever runs the wedding, by first name. */
  readonly who: string;
}

/** Who asked and when, and where it is now; and that AMPM wrote it down, when they did not send it themselves. */
function Standing({ request, who }: PageProps) {
  const written = writtenDown(request);
  return (
    <Panel title="Where it stands" testID="request-standing">
      <NumberedList items={standingSteps(request, who, useReaderId(), new Date())} />
      {written ? (
        <Text className="text-sm" testID="request-written-down">
          {written}
        </Text>
      ) : null}
    </Panel>
  );
}

/** The talk, and beside it where it stands and the way to take it back. */
function RequestBody({ request }: Pick<PageProps, "request">) {
  const team = useClientWedding(request.wedding.id).data?.team;
  const who = answererName(request, leadOf(team).name);
  return (
    <KeepState>
      <PageColumns
        main={<RequestThread request={request} who={who} />}
        side={
          <>
            <Standing request={request} who={who} />
            <RequestWithdraw request={request} />
          </>
        }
      />
    </KeepState>
  );
}

const RequestLoading = () => (
  <Stack
    gap={5}
    testID="request-loading"
    accessible
    accessibilityRole="progressbar"
    accessibilityLabel="Loading"
  >
    <Skeleton className="h-24 w-4/5 self-end rounded-md" />
    <Skeleton className="h-24 w-4/5 rounded-md" />
  </Stack>
);

export interface RequestScreenProps {
  readonly requestId: string;
  readonly hasMany: boolean;
}

/** Named by the family's own first words, it can run to five lines of a phone's title: then a step smaller. */
const LONG_NAME = 40;
const titleSize = (title: string): string =>
  title.length > LONG_NAME ? "text-4xl md:text-5xl lg:text-6xl" : "lg:text-6xl";

interface HeadProps {
  /** Undefined while it loads, and when it can't be read: its wedding, whose parts stand here, isn't known. */
  readonly request: ClientRequestDetail | undefined;
  readonly hasMany: boolean;
  readonly onBack: () => void;
}

/** Its name, its number and what it is about, and of which wedding where they have more than one. */
function RequestHead({ request, hasMany, onBack }: HeadProps) {
  const number = request && requestNumber(request);
  return (
    <Stack gap={4} className="md:pb-2 lg:gap-6 lg:pb-4">
      <ScreenHeader
        // Drawn afresh once its name is known: in a browser a title keeps the size it had before.
        key={request?.id}
        size="display"
        title={request?.title ?? "Request"}
        titleClassName={titleSize(request?.title ?? "")}
        subtitle={hasMany && request ? `${number}. ${request.wedding.name}` : number}
        onBack={onBack}
        backLabel="All requests"
      />
      {request ? (
        <OwnWeddingTabs projectId={request.wedding.id} section="requests" onReselect={onBack} />
      ) : null}
    </Stack>
  );
}

/**
 * CP-37 (ARequest): one thing the family asked, the talk about it, and where it stands beside that. Either of them writes
 * back until it is finished; whoever asked can take it back. At `/portal/wedding/requests/[requestId]`.
 *
 *   <RequestScreen requestId={requestId} hasMany={weddings.length > 1} />
 */
export function RequestScreen({ requestId, hasMany }: RequestScreenProps) {
  const { data, isError, error, refetch } = useClientRequest(requestId);
  const back = useBackTo(REQUESTS);
  const goToSignIn = useGoToSignIn();
  return (
    <Screen
      width="split"
      header={<RequestHead request={data} hasMany={hasMany} onBack={back} />}
      testID="request-screen"
    >
      {data ? <RequestBody request={data} /> : null}
      {isError && !data ? (
        <QueryErrorState
          error={error}
          onRetry={() => void refetch()}
          onSignIn={goToSignIn}
          notFound={{
            title: "This request isn’t here",
            description: "It may have been removed, or it’s for another wedding.",
            action: { label: "See your requests", onPress: back },
          }}
        />
      ) : null}
      {data || isError ? null : <RequestLoading />}
    </Screen>
  );
}
