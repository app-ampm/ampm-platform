import { clientAmount, type SubscriptionReportRow } from "@ampm/core";
import {
  DataTable,
  EmptyState,
  LoadMore,
  MoneyText,
  QueryErrorState,
  Stack,
  Text,
  useLayoutAt,
} from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import { PhoneRow } from "@/components/phone-row";
import { RowList } from "@/components/row-list";
import { TablePanel } from "@/components/table-panel";
import { ViewPick } from "@/components/view-pick";
import { useGoToSignIn } from "@/navigation/sign-in";

import { TableLoading } from "../hotels-admin/table-card";
import { financeColumns } from "./finance-columns";
import { FINANCE_TABS } from "./finance-tab";
import { financeEmptyCopy, planPhoneWords, reportRowSummary } from "./finance.format";
import type { FinanceState } from "./use-finance-screen";

export interface FinancePlansProps extends Omit<FinanceState["body"], "canRun" | "canReadLedger"> {
  /** Opens the record sheet for a plan; left out in the other views and for whoever may not record. */
  readonly onRecord: ((row: SubscriptionReportRow) => void) | undefined;
}

type RowsProps = Omit<FinancePlansProps, "onTab">;

function PlansTable({ tab, report, selected, onSelect, onRecord, linkTo }: RowsProps) {
  const isDesktop = useLayoutAt("lg");
  return (
    <TablePanel>
      <DataTable
        columns={financeColumns(tab, { now: new Date(), isDesktop })}
        rows={report.items}
        keyExtractor={(row) => row.subscriptionId}
        onRowPress={onRecord ? (row) => onSelect(row.subscriptionId) : undefined}
        rowLink={onRecord ? undefined : (row) => linkTo(row.subscriptionId)}
        rowAccessibilityLabel={reportRowSummary}
        selectedKey={onRecord ? selected?.subscriptionId : undefined}
        testID="finance-table"
      />
    </TablePanel>
  );
}

function PlansRows({ tab, report, onRecord, linkTo }: RowsProps) {
  const now = new Date();
  return (
    <RowList>
      {report.items.map((row, index) => (
        <PhoneRow
          key={row.subscriptionId}
          title={row.accountName}
          {...planPhoneWords(tab, row, now)}
          trailing={<MoneyText amount={clientAmount(row.amount.minor)} weight="extrabold" />}
          press={onRecord ? { onPress: () => onRecord(row) } : linkTo(row.subscriptionId)}
          label={reportRowSummary(row)}
          isFirst={index === 0}
          testID={`finance-row-${row.subscriptionId}`}
        />
      ))}
    </RowList>
  );
}

function PlansBody(props: RowsProps) {
  const { tab, report } = props;
  const goToSignIn = useGoToSignIn();
  const isWide = useLayoutAt("md");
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
      {isWide ? <PlansTable {...props} /> : <PlansRows {...props} />}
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
    <Text tone="muted" className="text-md">
      {`A plan opens by itself when a client pays online. ${how}`}
    </Text>
  );
}

/**
 * What clients owe and hold, on the page in the team's new look: which plans to show, then who, for which plan, since
 * when and how much. For whoever may record a payment, a desk's row is picked for the gold button and a phone's opens
 * the sheet; any other row opens the plan.
 *
 *   <FinancePlans {...plans} onRecord={openSheet} />
 */
export function FinancePlans({ onTab, ...rows }: FinancePlansProps) {
  const isWide = useLayoutAt("md");
  const pick = (
    <ViewPick
      label="Which plans"
      views={FINANCE_TABS}
      value={rows.tab}
      usual="awaiting"
      onChange={onTab}
      testID="finance-tab"
    />
  );
  return (
    <Stack gap={5} testID="finance-subscriptions">
      {isWide ? <ListTools>{pick}</ListTools> : pick}
      <PlansBody {...rows} />
      {rows.onRecord && rows.report.items.length > 0 ? <RecordNote isWide={isWide} /> : null}
    </Stack>
  );
}
