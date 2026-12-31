import { useState } from "react";

import { useCancelGuestBatch } from "@ampm/api-client";
import type { GuestBatch } from "@ampm/core";
import { Button, ConfirmSheet, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  batchChip,
  CHANNEL_WORDS,
  failedWords,
  homesWords,
  momentWords,
  whoWords,
} from "./guest-messages.format";
import { SendAgain } from "./send-again";

export interface BatchBesideProps {
  readonly projectId: string;
  readonly batch: GuestBatch;
}

/** How many of a batch have still to go, on their own or by hand. */
const leftOf = ({ counts: { waiting, sending, byHand } }: GuestBatch): number =>
  waiting + sending + byHand;

/** Stops what has not gone, once somebody says so twice. */
function CallOff({ projectId, batch }: BatchBesideProps) {
  const [isAsking, setAsking] = useState(false);
  const cancel = useCancelGuestBatch({ projectId, batchId: batch.id });
  const change = useSheetChange(() => setAsking(false));
  const callOff = (): void => {
    if (cancel.isPending) return;
    change(cancel, undefined, () => ({ title: "Called off", tone: "success" }));
  };
  return (
    <>
      <Button
        variant="link"
        onPress={() => setAsking(true)}
        className="self-start"
        testID="batch-cancel"
      >
        Call off the rest
      </Button>
      <ConfirmSheet
        open={isAsking}
        onClose={() => setAsking(false)}
        title="Call off the rest?"
        description={`${homesWords(leftOf(batch))} won’t get it. What has gone can’t be taken back.`}
        confirmLabel="Call it off"
        cancelLabel="Keep it"
        destructive
        loading={cancel.isPending}
        onConfirm={callOff}
        testID="batch-cancel-ask"
      />
    </>
  );
}

/** What went, to whom and by whom, and how to stop the rest of it. */
function BatchFacts({ projectId, batch }: BatchBesideProps) {
  const { messages } = useGuestPermissions();
  const { invitation, versionNumber, channel, state, sendAt, askedBy } = batch;
  const now = new Date();
  const isAhead = state === "scheduled";
  const canCallOff = messages.canChange && state !== "cancelled" && leftOf(batch) > 0;
  return (
    <Panel title="This batch" testID="batch-facts">
      <FactRows
        isNarrow
        items={[
          { key: "what", label: "What", value: `${invitation.title}, version ${versionNumber}` },
          { key: "who", label: "To", value: whoWords(batch) },
          { key: "how", label: "By", value: CHANNEL_WORDS[channel] },
          {
            key: "when",
            label: isAhead ? "Goes out" : "Went out",
            value: momentWords(sendAt, now),
          },
          { key: "by", label: "Asked by", value: askedBy?.name ?? "Nobody. It goes by itself" },
          { key: "state", label: "Now", value: batchChip(batch, now).label },
        ]}
      />
      {canCallOff ? <CallOff projectId={projectId} batch={batch} /> : null}
    </Panel>
  );
}

/**
 * Beside a batch's homes: on ivory what did not arrive, for whoever may send it again, and what the batch is.
 *
 *   <BatchBeside projectId={projectId} batch={batch} />
 */
export function BatchBeside(props: BatchBesideProps) {
  const { batch } = props;
  const { messages } = useGuestPermissions();
  const { failed } = batch.counts;
  return (
    <>
      {messages.canSend && batch.state !== "cancelled" && failed > 0 ? (
        <Panel tone="ivory" title={failedWords(failed)} testID="batch-failed">
          <Text className="pb-2 text-md">
            {`Put ${failed === 1 ? "the number or email" : "their numbers or emails"} right first. Then send it once more.`}
          </Text>
          <SendAgain {...props} look="card" />
        </Panel>
      ) : null}
      <BatchFacts {...props} />
    </>
  );
}
