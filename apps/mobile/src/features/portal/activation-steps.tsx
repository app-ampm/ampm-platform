import { ProgressBar, Row, Text } from "@ampm/ui";

const STEPS = 3;

/**
 * Where the client stands before the hotels open (CP-11): three steps, one for the wedding's
 * details, one for the payment and one for the hotels.
 */
export function ActivationSteps({ weddingDone }: { readonly weddingDone: boolean }) {
  return (
    <Row gap={3} align="center" testID="activation-steps">
      <ProgressBar
        value={(weddingDone ? 1 : 0) / STEPS}
        steps={STEPS}
        label="Opening your hotels"
        valueText={`${weddingDone ? 1 : 0} of ${STEPS} done`}
        className="w-28"
      />
      <Text variant="eyebrow" weight="bold" className="flex-1">
        Your wedding, payment, then hotels open
      </Text>
    </Row>
  );
}
