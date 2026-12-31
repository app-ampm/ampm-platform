import type { PlanAdminView } from "@ampm/core";
import { Section } from "@ampm/ui";

import { OpenRow } from "@/components/open-row";
import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";

import { planLine, planStatusChip } from "./plan-admin.format";

export interface PlanRowsProps {
  readonly plans: readonly PlanAdminView[];
  /** The plan that stands open beside the list. */
  readonly openId: string | undefined;
  readonly onOpen: (plan: PlanAdminView) => void;
}

/**
 * Every plan there is (APlansAdm): what it costs and for how long, who has it now, and whether it is sold.
 *
 *   <PlanRows plans={plans} openId={open?.id} onOpen={open} />
 */
export function PlanRows({ plans, openId, onOpen }: PlanRowsProps) {
  return (
    <Section title="What clients can buy" testID="plan-rows">
      <RowList>
        {plans.map((plan) => {
          const status = planStatusChip(plan.status);
          return (
            <OpenRow
              key={plan.id}
              title={plan.name}
              subtitle={planLine(plan)}
              trailing={<StatusMark {...status} />}
              isOpen={plan.id === openId}
              onPress={() => onOpen(plan)}
              accessibilityLabel={`${plan.name}: ${planLine(plan)}. ${status.label}`}
              testID={`plan-row-${plan.planKey}`}
            />
          );
        })}
      </RowList>
    </Section>
  );
}
