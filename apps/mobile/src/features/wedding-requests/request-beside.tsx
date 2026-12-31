import { View } from "react-native";

import { useTeamRequest } from "@ampm/api-client";
import type { StaffClientRequestDetail } from "@ampm/core";
import { Button, Row, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { usePageLink } from "@/navigation/use-page-link";

import { teamRequestChip, teamRequestHref } from "./queue.format";
import { RequestCost } from "./request-cost";
import { RequestFacts } from "./request-facts";
import { RequestTalk } from "./request-talk";

interface WholeProps {
  readonly request: StaffClientRequestDetail;
  readonly isOnItsWedding: boolean;
}

/** What it is called, over where it stands and its number. */
function Heading({ request: { title, status, number } }: Pick<WholeProps, "request">) {
  return (
    <Stack gap={2}>
      <Text variant="heading" accessibilityRole="header" aria-level={2}>
        {title}
      </Text>
      <Row gap={3} align="center">
        <StatusMark {...teamRequestChip(status)} testID="request-status" />
        <Text tone="muted" className="text-sm">
          {`Request ${number}`}
        </Text>
      </Row>
    </Stack>
  );
}

/** The talk and what is known of the request: beside each other where both have room, else one under the other. */
function Whole({ request, isOnItsWedding }: WholeProps) {
  const link = usePageLink();
  return (
    <View className="flex-row flex-wrap items-start gap-9" testID="request-beside">
      <View className="min-w-0 grow basis-96 gap-5">
        <Heading request={request} />
        <RequestTalk request={request} />
        <Button
          variant="link"
          size="sm"
          {...link(teamRequestHref(request.id))}
          testID="request-open-page"
        >
          Open it on its own page
        </Button>
      </View>
      <View className="min-w-0 grow basis-64 gap-6">
        <RequestCost request={request} isStacked />
        <RequestFacts request={request} isOnItsWedding={isOnItsWedding} isStacked />
      </View>
    </View>
  );
}

export interface RequestBesideProps {
  readonly requestId: string;
  readonly isOnItsWedding: boolean;
}

/**
 * The chosen request beside the list, at a desk (AReqTeam): what they asked and the answer, with what a yes would mean
 * and the facts of it at the right, or under it where the window is narrower.
 *
 *   <RequestBeside key={chosen.id} requestId={chosen.id} isOnItsWedding />
 */
export function RequestBeside({ requestId, isOnItsWedding }: RequestBesideProps) {
  const request = useTeamRequest(requestId);
  if (request.isError) {
    return (
      <SectionError
        title="This request"
        error={request.error}
        onRetry={() => void request.refetch()}
      />
    );
  }
  if (request.isPending) {
    return <Skeleton className="h-96 w-full rounded-md" testID="request-beside-loading" />;
  }
  return <Whole request={request.data} isOnItsWedding={isOnItsWedding} />;
}
