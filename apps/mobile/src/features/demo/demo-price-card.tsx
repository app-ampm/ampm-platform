import { clientAmount, type PlanPublicView } from "@ampm/core";
import { Card, Stack, Text, formatMoney } from "@ampm/ui";

import { termWords } from "../portal/portal.format";

/**
 * What the real thing costs, on the demo home (Portal-Demo): the plan AMPM sells today, from the public
 * catalogue. A prospect can't buy it here; AMPM opens the account when they are ready (Flow 1).
 */
export function DemoPriceCard({ plan }: { readonly plan: PlanPublicView }) {
  const price = formatMoney(clientAmount(plan.price.minor, plan.price.currency)).text;
  const length = plan.termDays === null ? "" : ` for ${termWords(plan.termDays)}`;
  return (
    <Card className="grow" testID="demo-price">
      <Stack gap={1.5}>
        <Text variant="eyebrow">What it costs</Text>
        <Text variant="heading" className="md:text-3xl">{`${price}${length}`}</Text>
        <Text tone="muted">Every hotel, and we check your dates. No renewal by itself.</Text>
      </Stack>
    </Card>
  );
}
