import { View } from "react-native";

import { usePayments } from "@ampm/api-client";
import { capitalised, type PaymentFinanceView } from "@ampm/core";
import {
  DataTable,
  InternalPanel,
  LoadMore,
  Section,
  SectionError,
  Text,
  type DataTableColumn,
} from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { TablePanel } from "@/components/table-panel";

import { paymentAmountLabel, paymentStatusTone } from "../accounts/payments.format";
import { TableLoading } from "../hotels-admin/table-card";
import {
  bankReference,
  financeDay,
  paidWithLabel,
  paymentForLabel,
  paymentStateLabel,
  paymentSummary,
} from "./finance.format";

const TITLE = "What has come in";
const SEEN_BY = "Only Finance and the Super Admin see this";

/** What a payment was for, then what Finance finds it by on the bank's statement (D-262). */
function ForCell({ payment }: { readonly payment: PaymentFinanceView }) {
  const reference = bankReference(payment);
  return (
    <View className="min-w-0">
      <Text numberOfLines={2} className="text-md">
        {paymentForLabel(payment.purpose)}
      </Text>
      {reference ? (
        <Text tone="muted" className="text-sm" numberOfLines={2}>
          {reference}
        </Text>
      ) : null}
    </View>
  );
}

type Column = DataTableColumn<PaymentFinanceView>;

/** The day it arrived, or was written down while it has not. */
const dayColumn = (now: Date): Column => ({
  key: "day",
  header: "Day",
  width: 105,
  render: ({ id, paidAt, createdAt }) => (
    <Text weight="semibold" tone="primary" className="text-md tabular-nums" testID={`recent-${id}`}>
      {financeDay(paidAt ?? createdAt, now)}
    </Text>
  ),
});

const COLUMNS: readonly Column[] = [
  {
    key: "who",
    header: "Who",
    width: 160,
    grow: true,
    render: ({ accountName }) => (
      <Text numberOfLines={3} className="text-md">
        {accountName}
      </Text>
    ),
  },
  {
    key: "for",
    header: "For",
    width: 170,
    render: (payment) => <ForCell payment={payment} />,
  },
  {
    key: "amount",
    header: "Amount",
    width: 115,
    align: "end",
    render: ({ amount }) => (
      <Text tone="primary" className="text-md tabular-nums">
        {paymentAmountLabel(amount)}
      </Text>
    ),
  },
  {
    key: "how",
    header: "How",
    width: 135,
    render: ({ method }) => <Text className="text-md">{capitalised(paidWithLabel(method))}</Text>,
  },
  {
    key: "state",
    header: "Now",
    width: 140,
    render: ({ status }) => (
      <StatusMark label={paymentStateLabel(status)} tone={paymentStatusTone(status)} />
    ),
  },
];

function PaymentsBody({ payments }: { readonly payments: ReturnType<typeof usePayments> }) {
  if (payments.isPending) return <TableLoading testID="recent-loading" />;
  if (payments.items.length === 0) {
    return (
      <Text tone="muted" testID="recent-empty">
        Nothing has come in yet.
      </Text>
    );
  }
  return (
    <>
      <TablePanel stackBelow="lg" testID="recent-table">
        <DataTable
          stackBelow="lg"
          columns={[dayColumn(new Date()), ...COLUMNS]}
          rows={payments.items}
          keyExtractor={({ id }) => id}
          rowAccessibilityLabel={paymentSummary}
        />
      </TablePanel>
      <LoadMore
        hasMore={payments.hasMore}
        loading={payments.isLoadingMore}
        failed={payments.loadMoreError}
        onLoadMore={payments.loadMore}
        testID="recent-load-more"
      />
    </>
  );
}

/**
 * The money clients sent, newest first (ALedger): paid online and recorded transfers alike, from the finance ledger
 * (RESTRICTED-FINANCE). The screen shows it only to a role holding `crm.payments.read` (Finance, the Super Admin) and
 * leaves it out for Sales (W-5); its amounts are finance figures, so they stand in the `InternalPanel`, as on the
 * account page.
 *
 *   {canReadLedger ? <FinancePayments /> : null}
 */
export function FinancePayments() {
  const payments = usePayments({ direction: "inbound" });
  if (payments.isError) {
    return (
      <SectionError title={TITLE} error={payments.error} onRetry={() => void payments.refetch()} />
    );
  }
  return (
    <Section title={TITLE} testID="finance-payments">
      <InternalPanel look="page" label={SEEN_BY}>
        <PaymentsBody payments={payments} />
      </InternalPanel>
    </Section>
  );
}
