import { useRouter } from "expo-router";
import { useState } from "react";

import { useMe, useTeamRequestCounts } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import { Button, EmptyState } from "@ampm/ui";

import { WeddingHead } from "@/features/weddings/wedding-head";

import { teamRequestHref } from "./queue.format";
import { RequestsLoading, RequestsQueue } from "./requests-queue";
import { useWeddingRequestPermissions } from "./use-team-request-permissions";
import { WriteDownSheet } from "./write-down-sheet";

interface WeddingOf {
  readonly wedding: WeddingProjectStaffView;
}

/** The way to write one down for the family after a call, for whoever runs the wedding, and its sheet. */
function WriteDown({ wedding }: WeddingOf) {
  const router = useRouter();
  const [isWriting, setIsWriting] = useState(false);
  return (
    <>
      <Button variant="secondary" onPress={() => setIsWriting(true)} testID="requests-write-down">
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
  const counts = useTeamRequestCounts(wedding.id).data;
  return <RequestsQueue counts={counts} projectId={wedding.id} />;
}

function RequestsBody({ wedding }: WeddingOf) {
  const { canOpen } = useWeddingRequestPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (!isKnown) return <RequestsLoading />;
  if (!canOpen) return <EmptyState icon="lock" title="Requests aren’t part of your role" />;
  return <OpenRequests wedding={wedding} />;
}

/**
 * What one wedding's family asks of AMPM (TW-42, AReqTeam), as a page of the wedding: what waits for an answer, taking
 * one, answering it beside the list, and writing one down for them after a call. The Hotel team sees those about the
 * hotel.
 *
 *   <WeddingRequests wedding={wedding} />
 */
export function WeddingRequests({ wedding }: WeddingOf) {
  const { canOpen, canWriteDown } = useWeddingRequestPermissions(wedding);
  return (
    <>
      <WeddingHead
        wedding={wedding}
        section="requests"
        actions={canOpen && canWriteDown ? <WriteDown wedding={wedding} /> : undefined}
      />
      <RequestsBody wedding={wedding} />
    </>
  );
}
