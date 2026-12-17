import { usePortalPlan } from "@ampm/api-client";
import { Card, Link, Row, Stack, StatusChip, Text, cn } from "@ampm/ui";

import { planChip, planTermLine } from "./plan-status.format";

/**
 * The subscription on peacock glass (D4, P2; CP-01's subscription card, D-217): the plan's name, its
 * status and when the term ends, with the plan page a tap away. Until the plan loads, or if it cannot,
 * it says what `/me` already shows: hotel discovery is active. Beside D4's taller search card the
 * caller can spread it (`justify-between`): the label at the top, the plan at the foot.
 */
export function DiscoveryStatusCard({ className }: { readonly className?: string | undefined }) {
  const current = usePortalPlan().data?.current;
  const chip = current ? planChip(current.status) : { label: "Active", tone: "success" as const };
  return (
    <Card tone="peacock" className={cn("gap-2", className)} testID="discovery-status-card">
      <Row gap={3} justify="between">
        {/* Pearl 80% on peacock glass: pearl 58% falls under 4.5:1 there. */}
        <Text variant="eyebrow" tone="body">
          Your plan
        </Text>
        <StatusChip label={chip.label} tone={chip.tone} size="sm" />
      </Row>
      <Stack gap={2}>
        <Text variant="heading">{current?.planName ?? "Hotel discovery"}</Text>
        <Text tone="body">
          {current ? planTermLine(current) : "You can now search all hotels."}
        </Text>
        <Link
          href="/portal/plan"
          variant="standalone"
          textVariant="label"
          accessibilityLabel="Manage your plan and see your payments"
          testID="manage-plan-link"
        >
          Manage your plan →
        </Link>
      </Stack>
    </Card>
  );
}
