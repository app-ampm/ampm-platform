import { useRetryGuestBatch } from "@ampm/api-client";
import type { GuestBatch } from "@ampm/core";
import { Button } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { failedWords, homesWords } from "./guest-messages.format";

export interface SendAgainProps {
  readonly projectId: string;
  readonly batch: GuestBatch;
  /** `row`: quiet, at the end of its row. `card`: the one button of a card. */
  readonly look: "row" | "card";
}

/**
 * Sends what of a batch did not arrive once more (ASendInvites' "Send 3 again"), at once or in the morning.
 *
 *   <SendAgain projectId={projectId} batch={batch} look="row" />
 */
export function SendAgain({ projectId, batch, look }: SendAgainProps) {
  const retry = useRetryGuestBatch({ projectId, batchId: batch.id });
  const change = useSheetChange(() => undefined);
  const { failed } = batch.counts;
  const isCard = look === "card";
  const again = (): void => {
    if (retry.isPending) return;
    change(retry, undefined, ({ homes }) => ({
      title: `Sending it to ${homesWords(homes)} again`,
      tone: "success",
    }));
  };
  return (
    <Button
      variant={isCard ? "primary" : "link"}
      size={isCard ? "lg" : "sm"}
      fullWidth={isCard}
      loading={retry.isPending}
      onPress={again}
      accessibilityLabel={`Send ${failed} again: ${failedWords(failed)}`}
      testID={isCard ? "batch-retry" : `batch-retry-${batch.id}`}
    >
      {`Send ${failed} again`}
    </Button>
  );
}
