import { View } from "react-native";

import { usePayments } from "@ampm/api-client";
import type { PaymentFinanceView } from "@ampm/core";
import {
  DataTable,
  InternalPanel,
  LoadMore,
  SectionError,
  Skeleton,
  Stack,
  StatusChip,
  Text,
  useLayoutAt,
  type DataTableColumn,
} from "@ampm/ui";

import { paymentAmountLabel, paymentStatusTone } from "../accounts/payments.format";
import {
  bankReference,
  financeDay,
  paidWithLabel,
  paymentForLabel,
  paymentStateLabel,
  paymentSummary,
} from "./finance.format";

/** What a payment was for and how it came, then what Finance finds it by on the bank's statement (D-262). */
function ForCell({ payment }: { readonly payment: PaymentFinanceView }) {
  const reference = bankReference(payment);
  return (
    <View className="min-w-0">
      <Text numberOfLines={2}>
        {`${paymentForLabel(payment.purpose)}, ${paidWithLabel(payment.method)}`}
      </Text>
      {reference ? (
        <Text tone="muted" className="text-md" numberOfLines={2}>
          {reference}
        </Text>
      ) : null}
    </View>
  );
}

// The widths add up to 620, inside the panel at 768 beside the folded menu.
function columnsAt(now: Date, isDesktop: boolean): DataTableColumn<PaymentFinanceView>[] {
  return [
    {
      key: "from",
      header: "From",
      width: isDesktop ? 220 : 140,
      grow: true,
      render: (payment) => (
        <Text weight="bold" numberOfLines={3} testID={`recent-${payment.id}`}>
          {payment.accountName}
        </Text>
      ),
    },
    {
      key: "for",
      header: "For",
      width: isDesktop ? 200 : 130,
      grow: isDesktop,
      render: (payment) => <ForCell payment={payment} />,
    },
    {
      key: "when",
      header: "When",
      width: isDesktop ? 150 : 80,
      render: (payment) => (
        <Text className="tabular-nums">{financeDay(payment.paidAt ?? payment.createdAt, now)}</Text>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      width: 110,
      align: "end",
      render: (payment) => (
        <Text weight="extrabold" className="tabular-nums">
          {paymentAmountLabel(payment.amount)}
        </Text>
      ),
    },
    {
      key: "state",
      header: "Now",
      width: isDesktop ? 170 : 160,
      render: (payment) => (
        <StatusChip
          label={paymentStateLabel(payment.status)}
          tone={paymentStatusTone(payment.status)}
          size="sm"
        />
      ),
    },
  ];
}

function PaymentsBody({ payments }: { readonly payments: ReturnType<typeof usePayments> }) {
  const isDesktop = useLayoutAt("lg");
  if (payments.isPending) return <Skeleton className="h-24 w-full" testID="recent-loading" />;
  if (payments.items.length === 0) {
    return (
      <Text tone="muted" testID="recent-empty">
        Nothing has come in yet.
      </Text>
    );
  }
  return (
    <Stack gap={4}>
      <DataTable
        className="md:-mx-3"
        columns={columnsAt(new Date(), isDesktop)}
        rows={payments.items}
        keyExtractor={(payment) => payment.id}
        rowAccessibilityLabel={paymentSummary}
      />
      <LoadMore
        hasMore={payments.hasMore}
        loading={payments.isLoadingMore}
        failed={payments.loadMoreError}
        onLoadMore={payments.loadMore}
        testID="recent-load-more"
      />
    </Stack>
  );
}

/**
 * The money clients sent, newest first: paid online and recorded transfers alike, from the finance ledger
 * (RESTRICTED-FINANCE). The screen shows it only to a role holding `crm.payments.read` (Finance, the Super
 * Admin) and leaves it out for Sales (W-5); its amounts are finance figures, so they stand in the
 * `InternalPanel`, as on the account page.
 *
 *   {canReadLedger ? <FinancePayments /> : null}
 */
export function FinancePayments() {
  const payments = usePayments({ direction: "inbound" });
  if (payments.isError) {
    return (
      <SectionError
        title="What has come in"
        error={payments.error}
        onRetry={() => void payments.refetch()}
      />
    );
  }
  return (
    <InternalPanel
      label="What has come in, for Finance and the Super Admin"
      testID="finance-payments"
    >
      <PaymentsBody payments={payments} />
    </InternalPanel>
  );
}
