import { Garland, Row, Text } from "@ampm/ui";

const STEPS = 3;

/**
 * Where the client stands before the hotels open (CP-11): three marigolds, one for the wedding's
 * details, one for the payment and one for the hotels.
 */
export function ActivationGarland({ weddingDone }: { readonly weddingDone: boolean }) {
  return (
    <Row gap={3} align="center" testID="activation-steps">
      <Garland
        steps={STEPS}
        done={weddingDone ? 1 : 0}
        label="Opening your hotels"
        className="w-28"
      />
      <Text variant="eyebrow" weight="bold" className="flex-1">
        Your wedding, payment, then hotels open
      </Text>
    </Row>
  );
}
