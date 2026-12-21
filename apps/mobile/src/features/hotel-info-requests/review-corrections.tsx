import { formatMoment, type HotelInfoRequestCorrectionView } from "@ampm/core";
import { Row, Stack, StatusChip, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

/** One correction: when it was asked for, whether staff marked it handled, and the message. */
function CorrectionRow({ correction }: { readonly correction: HotelInfoRequestCorrectionView }) {
  return (
    <Stack gap={1} testID="review-correction">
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
    </Stack>
  );
}

export interface ReviewCorrectionsProps {
  readonly corrections: readonly HotelInfoRequestCorrectionView[];
}

/**
 * The corrections a contributor asked for after submitting (plan §4.6, TW-100; RESTRICTED-CONTACT), read
 * here, newest the API gives first: each its message, when it was asked for, and whether it is handled.
 * Read-only in Slice 8b. Nothing shows while there are none.
 *
 *   <ReviewCorrections corrections={submission.corrections} />
 */
export function ReviewCorrections({ corrections }: ReviewCorrectionsProps) {
  if (corrections.length === 0) return null;
  return (
    <Panel title="Corrections they asked for" testID="review-corrections">
      <Stack gap={4}>
        {corrections.map((correction) => (
          <CorrectionRow key={correction.id} correction={correction} />
        ))}
      </Stack>
    </Panel>
  );
}
