import { useReconciliationSummary } from "@ampm/api-client";
import type { ReconciliationSummary as Summary } from "@ampm/core";
import { SectionError, Skeleton, Stack, Text, useLayoutAt } from "@ampm/ui";

import { PageFigures } from "@/components/page-figures";

import {
  isForFinance,
  kindCaption,
  kindLabel,
  latestReportLabel,
  matchedCaption,
  policyCaption,
} from "./reconciliation.format";

const KINDS = ["not_in_ampm", "differs", "not_settled"] as const;

/** How many payments still need a look, by what is wrong with them; a desk has room to say what that means. */
function OpenCounts({ open }: Pick<Summary, "open">) {
  const isWide = useLayoutAt("md");
  const figures = KINDS.map((kind) => ({
    key: kind,
    value: String(open[kind]),
    note: isWide ? `${kindLabel(kind)}. ${kindCaption(kind)}` : kindLabel(kind),
    isLate: open[kind] > 0 && isForFinance(kind),
  }));
  return <PageFigures figures={figures} testID="recon-open" />;
}

/**
 * Where the checking stands, as three figures (ALedger): how many payments still need a look, by what is wrong with
 * them; then how many matched, the latest report, and how often AMPM checks (TW-80, D-239).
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
  if (summary.isPending) {
    return <Skeleton className="h-28 w-full rounded-md" testID="recon-summary-loading" />;
  }
  const data = summary.data;
  return (
    <Stack gap={4.5} testID="recon-summary">
      <OpenCounts open={data.open} />
      <Stack gap={1}>
        <Text weight="semibold" tone="primary" className="text-md" testID="recon-matched">
          {`${matchedCaption(data)} ${latestReportLabel(data)}`}
        </Text>
        <Text className="text-md">{policyCaption(data)}</Text>
      </Stack>
    </Stack>
  );
}
