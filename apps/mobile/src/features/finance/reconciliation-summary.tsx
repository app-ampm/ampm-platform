import { useReconciliationSummary } from "@ampm/api-client";
import { Card, Grid, SectionError, Skeleton, Stack, Stat, Text } from "@ampm/ui";

import {
  kindCaption,
  kindLabel,
  latestReportLabel,
  matchedCaption,
  policyCaption,
} from "./reconciliation.format";

const KINDS = ["not_in_ampm", "differs", "not_settled"] as const;

/**
 * Where the checking stands, as the page's three night cards (Admin-Payments): how many payments still
 * need a look, by what is wrong with them; then how many matched, the latest report, and how often AMPM
 * checks (TW-80, D-239).
 *
 *   <ReconciliationSummary />
 */
export function ReconciliationSummary() {
  const summary = useReconciliationSummary();
  if (summary.isError) {
    return (
      <SectionError
        title="Where it stands"
        error={summary.error}
        onRetry={() => void summary.refetch()}
      />
    );
  }
  if (summary.isPending) return <Skeleton className="h-28 w-full" testID="recon-summary-loading" />;
  const data = summary.data;
  return (
    <Stack gap={3.5} testID="recon-summary">
      <Grid columns={{ md: 3 }} gap={3.5}>
        {KINDS.map((kind) => (
          <Card key={kind} tone="night" padding="none" className="grow rounded-2xl px-6 py-5">
            <Stat
              label={kindLabel(kind)}
              value={data.open[kind]}
              caption={kindCaption(kind)}
              testID={`recon-open-${kind}`}
            />
          </Card>
        ))}
      </Grid>
      <Stack gap={1}>
        <Text weight="semibold" testID="recon-matched">
          {`${matchedCaption(data)} ${latestReportLabel(data)}`}
        </Text>
        <Text tone="muted" className="text-md">
          {policyCaption(data)}
        </Text>
      </Stack>
    </Stack>
  );
}
