import { useWeddingDetails } from "@ampm/api-client";
import { Stack, Text } from "@ampm/ui";

import { PlanList } from "./plan-list";
import { WeddingStep } from "./wedding-step";

/**
 * The first plan for a client whose home is their wedding (D-315): everyone else buys it on the home. The
 * hotels of their wedding are open already, so it says what a plan adds; the details come first, then the
 * payment, as there (D-218).
 */
export function PlanFromWedding() {
  const isConfirmed = useWeddingDetails().data?.confirmedAt != null;
  return (
    <Stack gap={4} testID="plan-from-wedding">
      <Stack gap={1.5}>
        <Text variant="heading" accessibilityRole="header">
          See every hotel
        </Text>
        <Text tone="muted">
          Your wedding’s own hotels are open to you already. A plan opens all the others, with their
          rates.
        </Text>
      </Stack>
      {isConfirmed ? <PlanList /> : <WeddingStep />}
    </Stack>
  );
}
