import { Panel } from "@/components/panel";
import { useGoToSignIn } from "@/navigation/sign-in";
import type { CursorListResult } from "@ampm/api-client";
import type { SubscriptionReportRow } from "@ampm/core";
import {
  DataTable,
  EmptyState,
  FilterChip,
  LoadMore,
  QueryErrorState,
  Row,
  Skeleton,
  Stack,
  Text,
  useLayoutAt,
  type PageLink,
} from "@ampm/ui";

import { financeColumns } from "./finance-columns";
import { FINANCE_TABS, type FinanceTab } from "./finance-tab";
import { financeEmptyCopy, reportRowSummary } from "./finance.format";

export interface FinanceSubscriptionsProps {
  readonly tab: FinanceTab;
  readonly onTab: (tab: FinanceTab) => void;
  readonly report: CursorListResult<SubscriptionReportRow>;
  /** The unpaid plan the header's Record a payment acts on; none in the other views. */
  readonly selectedId: string | undefined;
  /** An unpaid plan pressed: it is picked. */
  readonly onSelect: (subscriptionId: string) => void;
  /** Any other plan's page. */
  readonly linkTo: (subscriptionId: string) => PageLink;
}

type BodyProps = Omit<FinanceSubscriptionsProps, "onTab">;

function ReportLoading() {
  return (
    <Stack gap={4} testID="finance-loading">
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-full" />
    </Stack>
  );
}

/** The loaded rows and the next-page footer. */
function ReportTable({ tab, report, selectedId, onSelect, linkTo }: BodyProps) {
  const isDesktop = useLayoutAt("lg");
  const isPicking = tab === "awaiting";
  return (
    <Stack gap={4}>
      <DataTable
        className="md:-mx-3"
        columns={financeColumns(tab, { now: new Date(), isDesktop })}
        rows={report.items}
        keyExtractor={(row) => row.subscriptionId}
        onRowPress={isPicking ? (row) => onSelect(row.subscriptionId) : undefined}
        rowLink={isPicking ? undefined : (row) => linkTo(row.subscriptionId)}
        rowAccessibilityLabel={reportRowSummary}
        selectedKey={selectedId}
        testID="finance-table"
      />
      <LoadMore
        hasMore={report.hasMore}
        loading={report.isLoadingMore}
        failed={report.loadMoreError}
        onLoadMore={report.loadMore}
        testID="finance-load-more"
      />
    </Stack>
  );
}

function ReportBody(props: BodyProps) {
  const goToSignIn = useGoToSignIn();
  const { tab, report } = props;
  if (report.isPending) return <ReportLoading />;
  if (report.isError) {
    return (
      <QueryErrorState
        error={report.error}
        onRetry={report.refetch}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see the payments" }}
      />
    );
  }
  if (report.items.length === 0) {
    return <EmptyState {...financeEmptyCopy(tab)} testID="finance-empty" />;
  }
  return <ReportTable {...props} />;
}

/**
 * What clients owe and hold (Admin-Payments' "From clients"): who, for which plan, since when, how much.
 * In the Not paid yet view a row picks whose payment the header's gold button records; in the others it
 * opens the plan, where Finance can pause it. Below 768 each row
 * is a block of its own, as every table's is.
 *
 *   <FinanceSubscriptions tab={tab} onTab={setTab} report={report} selectedId={id} onSelect={pick}
 *     linkTo={planLink} />
 */
export function FinanceSubscriptions({ onTab, ...body }: FinanceSubscriptionsProps) {
  return (
    <Stack gap={4.5}>
      <Row gap={2} wrap testID="finance-tabs">
        {FINANCE_TABS.map(({ value, label }) => (
          <FilterChip
            key={value}
            label={label}
            selected={body.tab === value}
            onPress={() => onTab(value)}
            testID={`finance-tab-${value}`}
          />
        ))}
      </Row>
      <Panel title="From clients" testID="finance-subscriptions">
        <ReportBody {...body} />
        {body.tab === "awaiting" ? (
          <Text tone="muted" className="text-md">
            A plan opens by itself when a client pays online. Record a bank transfer once it reaches
            the bank.
          </Text>
        ) : null}
      </Panel>
    </Stack>
  );
}
