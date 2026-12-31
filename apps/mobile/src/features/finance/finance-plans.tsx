import type { SubscriptionReportRow } from "@ampm/core";
import {
  DataTable,
  EmptyState,
  FilterChip,
  LoadMore,
  QueryErrorState,
  Stack,
  Text,
  useLayoutAt,
} from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import { TablePanel } from "@/components/table-panel";
import { useGoToSignIn } from "@/navigation/sign-in";

import { TableLoading } from "../hotels-admin/table-card";
import { financeColumns } from "./finance-columns";
import { FINANCE_TABS } from "./finance-tab";
import { financeEmptyCopy, reportRowSummary } from "./finance.format";
import type { FinanceState } from "./use-finance-screen";

export interface FinancePlansProps extends Omit<FinanceState["body"], "canRun" | "canReadLedger"> {
  /** Opens the record sheet for a plan; left out in the other views and for whoever may not record. */
  readonly onRecord: ((row: SubscriptionReportRow) => void) | undefined;
}

type RowsProps = Omit<FinancePlansProps, "onTab">;

/** For whoever may record a payment a desk's row is picked for the gold button and a phone's opens the sheet. */
function PlansTable({ tab, report, selected, onSelect, onRecord, linkTo }: RowsProps) {
  const isDesktop = useLayoutAt("lg");
  const isWide = useLayoutAt("md");
  const press = (row: SubscriptionReportRow): void =>
    isWide ? onSelect(row.subscriptionId) : onRecord?.(row);
  return (
    <TablePanel>
      <DataTable
        columns={financeColumns(tab, { now: new Date(), isDesktop })}
        rows={report.items}
        keyExtractor={(row) => row.subscriptionId}
        onRowPress={onRecord ? press : undefined}
        rowLink={onRecord ? undefined : (row) => linkTo(row.subscriptionId)}
        rowAccessibilityLabel={reportRowSummary}
        selectedKey={onRecord && isWide ? selected?.subscriptionId : undefined}
        testID="finance-table"
      />
    </TablePanel>
  );
}

function PlansBody(props: RowsProps) {
  const { tab, report } = props;
  const goToSignIn = useGoToSignIn();
  if (report.isPending) return <TableLoading testID="finance-loading" />;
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
  return (
    <Stack gap={4}>
      <PlansTable {...props} />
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

/** How a bank transfer is written down, for whoever may: a desk picks the plan first, a phone presses it. */
function RecordNote({ isWide }: { readonly isWide: boolean }) {
  const how = isWide
    ? "Once a bank transfer has arrived, pick who paid and record it."
    : "Once a bank transfer has arrived, press who paid to record it.";
  return (
    <Text className="text-md">{`A plan opens by itself when a client pays online. ${how}`}</Text>
  );
}

/**
 * What clients owe and hold (ALedger): a chip for each kind of plan, then who, for which plan, since when and how much.
 * For whoever may record a payment, a desk's row is picked for the gold button and a phone's opens the sheet; any other
 * row opens the plan.
 *
 *   <FinancePlans {...plans} onRecord={openSheet} />
 */
export function FinancePlans({ onTab, ...rows }: FinancePlansProps) {
  const isWide = useLayoutAt("md");
  return (
    <Stack gap={5} testID="finance-subscriptions">
      <ListTools isRolling={!isWide} testID="finance-tabs">
        {FINANCE_TABS.map(({ value, label }) => (
          <FilterChip
            key={value}
            label={label}
            selected={value === rows.tab}
            onPress={() => onTab(value)}
            testID={`finance-tab-${value}`}
          />
        ))}
      </ListTools>
      <PlansBody {...rows} />
      {rows.onRecord && rows.report.items.length > 0 ? <RecordNote isWide={isWide} /> : null}
    </Stack>
  );
}
