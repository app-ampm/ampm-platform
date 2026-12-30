import { useState } from "react";
import { useRouter } from "expo-router";

import { useMe, useTeamRequestCounts } from "@ampm/api-client";
import type { StaffRequestView, WeddingProjectStaffView } from "@ampm/core";
import { Button, EmptyState, Row, Stack, Text, useLayoutAt } from "@ampm/ui";

import { TableLoading } from "@/features/hotels-admin/table-card";

import { QueueChips } from "./queue-chips";
import { queueSentence, teamRequestHref } from "./queue.format";
import { RequestsQueue } from "./requests-queue";
import {
  useTeamRequestPermissions,
  useWeddingRequestPermissions,
} from "./use-team-request-permissions";
import { WriteDownSheet } from "./write-down-sheet";

interface WeddingOf {
  readonly wedding: WeddingProjectStaffView;
}

/** The way to write one down for the family, for whoever runs the wedding, and its sheet. */
function WriteDown({ wedding }: WeddingOf) {
  const router = useRouter();
  const isWide = useLayoutAt("md");
  const { canWriteDown } = useWeddingRequestPermissions(wedding);
  const [isWriting, setIsWriting] = useState(false);
  if (!canWriteDown) return null;
  return (
    <>
      <Button
        variant="night"
        icon="plus"
        fullWidth={!isWide}
        onPress={() => setIsWriting(true)}
        testID="requests-write-down"
      >
        Write one down for them
      </Button>
      <WriteDownSheet
        wedding={wedding}
        open={isWriting}
        onClose={() => setIsWriting(false)}
        onWritten={({ id }) => router.push(teamRequestHref(id))}
      />
    </>
  );
}

function OpenRequests({ wedding }: WeddingOf) {
  const { takesThemOn } = useTeamRequestPermissions();
  const [view, setView] = useState<StaffRequestView>("to_answer");
  const counts = useTeamRequestCounts(wedding.id).data;
  return (
    <Stack gap={4.5} testID="wedding-requests">
      <Row gap={4} justify="between" align="center" wrap>
        <Stack className="min-w-72 flex-1">
          <Text variant="title" accessibilityRole="header" aria-level={2}>
            Requests
          </Text>
          <Text tone="muted">{counts ? queueSentence(counts) : "What the family asks us"}</Text>
        </Stack>
        <WriteDown wedding={wedding} />
      </Row>
      <QueueChips {...{ counts, view, takesThemOn }} onView={setView} />
      <RequestsQueue view={view} projectId={wedding.id} />
    </Stack>
  );
}

/**
 * What one wedding's family asks of AMPM (TW-42, Admin-Requests), as a tab of the wedding: what waits for an
 * answer, taking one, answering it beside the list, and writing one down for them after a call. The Hotel team
 * sees those about the hotel.
 *
 *   <WeddingRequests wedding={wedding} />
 */
export function WeddingRequests({ wedding }: WeddingOf) {
  const { canOpen } = useWeddingRequestPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (!isKnown) return <TableLoading testID="requests-loading" />;
  if (!canOpen) return <EmptyState icon="lock" title="Requests aren’t part of your role" />;
  return <OpenRequests wedding={wedding} />;
}
