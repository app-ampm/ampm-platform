import { useReconciliationSummary } from "@ampm/api-client";
import { Card, Row, SectionError, Skeleton, Stack, Stat, Text } from "@ampm/ui";

import {
  kindLabel,
  latestReportLabel,
  matchedCaption,
  policyCaption,
} from "./reconciliation.format";

const KINDS = ["not_in_ampm", "differs", "not_settled"] as const;

/**
 * Where reconciliation stands: the open findings by kind, how many recent settlement lines matched,
 * the latest report and the policy behind the daily run (TW-80, D-239).
 */
export function ReconciliationSummary() {
  const summary = useReconciliationSummary();
  if (summary.isError) {
    return (
      <SectionError
        title="Reconciliation"
        error={summary.error}
        onRetry={() => void summary.refetch()}
      />
    );
  }
  if (summary.isPending) return <Skeleton className="h-28 w-full" testID="recon-summary-loading" />;
  const data = summary.data;
  return (
    <Card padding="md" testID="recon-summary">
      <Stack gap={3}>
        <Row gap={6} wrap>
          {KINDS.map((kind) => (
            <Stat
              key={kind}
              label={kindLabel(kind)}
              value={data.open[kind]}
              caption="open"
              testID={`recon-open-${kind}`}
            />
          ))}
        </Row>
        <Stack gap={1}>
          <Text variant="bodySmall" testID="recon-matched">
            {`${matchedCaption(data)} · ${latestReportLabel(data)}`}
          </Text>
          <Text variant="caption" tone="muted">
            {policyCaption(data)}
          </Text>
        </Stack>
      </Stack>
    </Card>
  );
}
