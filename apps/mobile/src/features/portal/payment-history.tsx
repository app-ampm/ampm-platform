import { View } from "react-native";

import { usePortalPayments } from "@ampm/api-client";
import { clientAmount, type PaymentClientView } from "@ampm/core";
import { Card, MoneyText, Row, SectionError, Skeleton, Stack, StatusChip, Text } from "@ampm/ui";

import { receiptLine } from "./plan-status.format";

/** One receipt: the amount, refunded or not, and what it paid for, how and when. */
function Receipt({ payment }: { readonly payment: PaymentClientView }) {
  return (
    <Stack gap={1} testID={`receipt-${payment.id}`}>
      <Row gap={2} align="center" justify="between">
        <MoneyText amount={clientAmount(payment.amount.minor, payment.amount.currency)} />
        {payment.status === "refunded" ? (
          <StatusChip label="Refunded" tone="neutral" size="sm" />
        ) : null}
      </Row>
      <Text variant="bodySmall" tone="muted">
        {receiptLine(payment.purpose, payment.method, payment.paidAt)}
      </Text>
    </Stack>
  );
}

function Receipts() {
  const payments = usePortalPayments();
  if (payments.isPending) {
    return (
      <View testID="payment-history-loading" accessible accessibilityLabel="Loading your payments">
        <Skeleton className="h-16 w-full rounded" />
      </View>
    );
  }
  if (payments.isError) {
    return (
      <SectionError
        title="Couldn’t load your payments"
        error={payments.error}
        onRetry={() => void payments.refetch()}
      />
    );
  }
  if (payments.data.items.length === 0) {
    return <Text tone="muted">No payments yet. Your receipts show here once you pay.</Text>;
  }
  return (
    <Stack gap={4}>
      {payments.data.items.map((payment) => (
        <Receipt key={payment.id} payment={payment} />
      ))}
    </Stack>
  );
}

export interface PaymentHistoryProps {
  readonly className?: string | undefined;
  /** Nothing at all, until there is a receipt: where the receipts are not what the page is about. */
  readonly hidesWhenEmpty?: boolean | undefined;
}

/** The client's own payment history (CP-11, D-217): the receipts AMPM shows them, newest first. */
export function PaymentHistory({ className, hidesWhenEmpty = false }: PaymentHistoryProps) {
  const payments = usePortalPayments();
  if (hidesWhenEmpty && (payments.data?.items.length ?? 0) === 0) return null;
  return (
    <Card tone="paper" className={className} testID="payment-history">
      <Stack gap={4}>
        <Text variant="heading">Payments</Text>
        <Receipts />
      </Stack>
    </Card>
  );
}
