import { useMarkHotelInfoRequestCorrection } from "@ampm/api-client";
import { formatMoment, type HotelInfoRequestCorrectionView } from "@ampm/core";
import { Button, Row, Stack, StatusChip, Text, useToast } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { refusalOf } from "./info-request.refusal";

/** Mark it done, or put a wrong tap back; the list is read again once saved, and a refusal is a toast. */
function MarkButton({ requestId, correction }: CorrectionRowProps) {
  const toast = useToast();
  const mark = useMarkHotelInfoRequestCorrection(requestId);
  const isHandled = correction.handledAt !== null;
  const press = (): void => {
    if (mark.isPending) return;
    mark.mutate(
      { correctionId: correction.id, isHandled: !isHandled },
      {
        onError: (refused) =>
          toast.show({ title: refusalOf(refused, "Could not save that").message, tone: "danger" }),
      },
    );
  };
  return (
    <Row>
      <Button
        variant={isHandled ? "ghost" : "secondary"}
        size="sm"
        icon={isHandled ? "undo" : "check"}
        loading={mark.isPending}
        onPress={press}
        testID={`review-correction-mark-${correction.id}`}
      >
        {isHandled ? "Not done yet" : "Mark as done"}
      </Button>
    </Row>
  );
}

interface CorrectionRowProps {
  readonly requestId: string;
  readonly correction: HotelInfoRequestCorrectionView;
}

/** One correction: when it was asked for, whether it is done, the message, and the button to say so. */
function CorrectionRow({ requestId, correction }: CorrectionRowProps) {
  return (
    <Stack gap={2} testID="review-correction">
      <Row gap={2} justify="between" wrap>
        <Text tone="muted" className="text-md">
          {formatMoment(correction.createdAt)}
        </Text>
        <StatusChip
          label={correction.handledAt ? "Done" : "To do"}
          tone={correction.handledAt ? "success" : "warning"}
        />
      </Row>
      <Text>{correction.message}</Text>
      <MarkButton requestId={requestId} correction={correction} />
    </Stack>
  );
}

export interface ReviewCorrectionsProps {
  readonly requestId: string;
  readonly corrections: readonly HotelInfoRequestCorrectionView[];
}

/**
 * The corrections a contributor asked for after submitting (plan §4.6, TW-100; RESTRICTED-CONTACT), newest
 * first as the API gives them: each its message, when it was asked for, and whether it is done, which
 * staff mark here and can put back (D-272). Nothing shows while there are none.
 *
 *   <ReviewCorrections requestId={request.id} corrections={submission.corrections} />
 */
export function ReviewCorrections({ requestId, corrections }: ReviewCorrectionsProps) {
  if (corrections.length === 0) return null;
  return (
    <Panel title="Corrections they asked for" testID="review-corrections">
      <Stack gap={4}>
        {corrections.map((correction) => (
          <CorrectionRow key={correction.id} requestId={requestId} correction={correction} />
        ))}
      </Stack>
    </Panel>
  );
}
