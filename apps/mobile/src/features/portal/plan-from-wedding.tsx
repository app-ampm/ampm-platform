import type { ReactNode } from "react";

import { useWeddingDetails } from "@ampm/api-client";
import { Section } from "@ampm/ui";

import { PlanList } from "./plan-list";
import { WeddingStep } from "./wedding-step";

/** Whether the wedding's details are confirmed: nobody pays before that (D-218). */
const useIsConfirmed = (): boolean => useWeddingDetails().data?.confirmedAt != null;

/**
 * The first plan for a client whose home is their wedding (D-315): everyone else buys it on the home. The
 * hotels of their wedding are open already, so it says what a plan adds; the details come first, then the
 * payment, which stands in the page's own side column (`usePlanToPay`).
 */
export function PlanFromWedding() {
  const isConfirmed = useIsConfirmed();
  return (
    <Section
      title="See every hotel"
      lead="Your wedding’s own hotels are open to you already. A plan opens all the others, with their rates."
      testID="plan-from-wedding"
    >
      {isConfirmed ? null : <WeddingStep />}
    </Section>
  );
}

/** What they pay for it with; null until the wedding's details are confirmed. */
export function usePlanToPay(): ReactNode {
  return useIsConfirmed() ? <PlanList /> : null;
}
