import { useTeamRequest } from "@ampm/api-client";
import type { StaffClientRequestDetail } from "@ampm/core";
import { Button, Card, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { usePageLink } from "@/navigation/use-page-link";

import { teamRequestHref } from "./queue.format";
import { RequestAnswer } from "./request-answer";
import { RequestNotes } from "./request-notes";
import { RequestSaid } from "./request-said";
import { RequestStanding } from "./request-standing";

interface WholeProps {
  readonly request: StaffClientRequestDetail;
  readonly isOnItsWedding: boolean;
}

/** All of it on one paper card: its words, where it stands and the answer. */
function Whole({ request, isOnItsWedding }: WholeProps) {
  const number = (
    <Text tone="muted" weight="semibold" className="text-md">
      {`Request ${request.number}`}
    </Text>
  );
  return (
    <Panel title={request.title} trailing={number}>
      <Stack gap={4.5}>
        <RequestSaid request={request} isUnderTitle />
        <RequestStanding request={request} isOnItsWedding={isOnItsWedding} />
        <RequestAnswer request={request} />
      </Stack>
    </Panel>
  );
}

export interface RequestBesideProps {
  readonly requestId: string;
  readonly isOnItsWedding: boolean;
}

/**
 * The chosen request beside the list, at a desk (Admin-Requests): what they asked, where it stands and the
 * answer on one paper card, with the team's own notes under it.
 *
 *   <RequestBeside key={chosen.id} requestId={chosen.id} isOnItsWedding />
 */
export function RequestBeside({ requestId, isOnItsWedding }: RequestBesideProps) {
  const request = useTeamRequest(requestId);
  const link = usePageLink();
  if (request.isError) {
    return (
      <Card tone="paper" className="rounded-3xl">
        <SectionError
          title="This request"
          error={request.error}
          onRetry={() => void request.refetch()}
        />
      </Card>
    );
  }
  if (request.isPending) {
    return <Skeleton className="h-96 w-full rounded-3xl" testID="request-beside-loading" />;
  }
  return (
    <Stack gap={3.5} testID="request-beside">
      <Whole request={request.data} isOnItsWedding={isOnItsWedding} />
      <RequestNotes requestId={requestId} />
      <Button
        variant="ghost"
        size="sm"
        iconEnd="arrow-right"
        {...link(teamRequestHref(requestId))}
        testID="request-open-page"
      >
        Open it on its own page
      </Button>
    </Stack>
  );
}
