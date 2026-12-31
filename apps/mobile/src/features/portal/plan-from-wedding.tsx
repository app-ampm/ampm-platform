import { useWeddingDetails } from "@ampm/api-client";
import { Section } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";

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
    <PageColumns
      isSideFirst={isConfirmed}
      main={
        <Section
          title="See every hotel"
          lead="Your wedding’s own hotels are open to you already. A plan opens all the others, with their rates."
        >
          {isConfirmed ? null : <WeddingStep />}
        </Section>
      }
      side={isConfirmed ? <PlanList /> : null}
      testID="plan-from-wedding"
    />
  );
}
