import type { PortalPlan, SubscriptionClientView } from "@ampm/core";
import { Card, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { planChip, planTermLine } from "./plan-status.format";

function Term({
  term,
  eyebrow,
}: {
  readonly term: SubscriptionClientView;
  readonly eyebrow: string;
}) {
  const chip = planChip(term.status);
  return (
    <Stack gap={2} testID={`plan-term-${term.id}`}>
      <Row gap={3} justify="between" align="center">
        <Text variant="eyebrow" tone="body">
          {eyebrow}
        </Text>
        <StatusChip label={chip.label} tone={chip.tone} size="sm" />
      </Row>
      <Text variant="heading">{term.planName}</Text>
      <Text tone="body">{planTermLine(term)}</Text>
    </Stack>
  );
}

/**
 * The client's plan on CP-11 (D-217): the current term with its status and end, and a paid renewal
 * waiting to start. Before the first payment there is nothing to show, so the caller leaves it out.
 */
export function PlanTermCard({ plan }: { readonly plan: PortalPlan }) {
  if (!plan.current && !plan.next) return null;
  return (
    <Card tone="peacock" testID="plan-term-card">
      <Stack gap={6}>
        {plan.current ? <Term term={plan.current} eyebrow="Your plan" /> : null}
        {plan.next ? <Term term={plan.next} eyebrow="Next term" /> : null}
      </Stack>
    </Card>
  );
}
