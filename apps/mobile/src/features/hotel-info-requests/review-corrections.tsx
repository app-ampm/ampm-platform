import { View } from "react-native";

import { useMarkHotelInfoRequestCorrection } from "@ampm/api-client";
import { formatMoment, type HotelInfoRequestCorrectionView } from "@ampm/core";
import { Button, Row, Section, Text, useToast } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";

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
    <Button
      variant="link"
      size="sm"
      loading={mark.isPending}
      onPress={press}
      testID={`review-correction-mark-${correction.id}`}
    >
      {isHandled ? "Not done yet" : "Mark as done"}
    </Button>
  );
}

interface CorrectionRowProps {
  readonly requestId: string;
  readonly correction: HotelInfoRequestCorrectionView;
}

/** One correction: the message, when it was asked for, whether it is done, and the button to say so. */
function CorrectionRow({ requestId, correction }: CorrectionRowProps) {
  const isHandled = correction.handledAt !== null;
  return (
    <View className="border-t border-subtle pb-1.5 pt-3.5" testID="review-correction">
      <Row gap={4} justify="between" align="start">
        <Text tone="primary" className="min-w-0 flex-1">
          {correction.message}
        </Text>
        <StatusMark label={isHandled ? "Done" : "To do"} tone={isHandled ? "success" : "danger"} />
      </Row>
      <Row gap={4} justify="between" align="center" wrap>
        <Text tone="muted" className="text-sm">
          {formatMoment(correction.createdAt)}
        </Text>
        <MarkButton requestId={requestId} correction={correction} />
      </Row>
    </View>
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
    <Section title="Corrections they asked for" testID="review-corrections">
      <RowList>
        {corrections.map((correction) => (
          <CorrectionRow key={correction.id} requestId={requestId} correction={correction} />
        ))}
      </RowList>
    </Section>
  );
}
