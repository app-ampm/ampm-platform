import { View } from "react-native";

import { usePayments, useStaffAccess } from "@ampm/api-client";
import type { PaymentFinanceView } from "@ampm/core";
import { InternalPanel, LoadMore, Row, SectionError, Skeleton, Text } from "@ampm/ui";

import {
  paymentAmountLabel,
  paymentDirectionLabel,
  paymentMethodLabel,
  paymentPaidLabel,
  paymentPurposeLabel,
  paymentReferenceLabel,
  paymentStatusLabel,
  paymentStatusTone,
} from "./payments.format";
import { StatusMark } from "@/components/status-mark";

const PAYMENTS_PERMISSION = "crm.payments.read";

/** "Paid in, subscription, UPI, 6 November 2026": which way the money went, what for, how and when. */
function paymentLine(payment: PaymentFinanceView): string {
  return [
    paymentDirectionLabel(payment.direction),
    paymentPurposeLabel(payment.purpose).toLowerCase(),
    paymentMethodLabel(payment.method),
    paymentPaidLabel(payment.paidAt),
  ].join(", ");
}

/** One payment in the ledger: the amount and where it stands, then what it was and its reference. */
function PaymentRow({
  payment,
  isFirst,
}: {
  readonly payment: PaymentFinanceView;
  readonly isFirst: boolean;
}) {
  const reference = paymentReferenceLabel(payment);
  return (
    <View
      className={isFirst ? "gap-0.5 pb-3" : "gap-0.5 border-t border-subtle py-3"}
      testID={`payment-${payment.id}`}
    >
      <Row gap={2} justify="between">
        <Text weight="semibold" className="flex-1 text-lg tabular-nums">
          {paymentAmountLabel(payment.amount)}
        </Text>
        <StatusMark
          label={paymentStatusLabel(payment.status)}
          tone={paymentStatusTone(payment.status)}
        />
      </Row>
      <Text className="text-sm">{paymentLine(payment)}</Text>
      {reference ? (
        <Text tone="muted" numberOfLines={1} className="text-sm">
          {reference}
        </Text>
      ) : null}
    </View>
  );
}

/** The payments, with more on request. */
function PaymentList({ payments }: { readonly payments: ReturnType<typeof usePayments> }) {
  return (
    <View>
      {payments.items.map((payment, index) => (
        <PaymentRow key={payment.id} payment={payment} isFirst={index === 0} />
      ))}
      <LoadMore
        hasMore={payments.hasMore}
        loading={payments.isLoadingMore}
        failed={payments.loadMoreError}
        onLoadMore={payments.loadMore}
        testID="payments-load-more"
      />
    </View>
  );
}

export interface AccountPaymentsProps {
  readonly accountId: string;
  /** Narrows the ledger to one subscription's payments (TW-14, D-216). */
  readonly subscriptionId?: string | undefined;
}

/**
 * The account's payment ledger (RESTRICTED-FINANCE). Shown only to a role that holds `crm.payments.read`
 * (FA/SA): the section is hidden for everyone else and its query is disabled, so a denied role never
 * drives a forever-refused retry; the server is the real gate (denial is a 404). Amounts are internal
 * figures (`InternalPanel`), never a client-facing `MoneyText`.
 *
 *   <AccountPayments accountId={account.id} />
 */
export function AccountPayments({ accountId, subscriptionId }: AccountPaymentsProps) {
  const canRead = useStaffAccess().holds(PAYMENTS_PERMISSION);
  const payments = usePayments({ accountId, subscriptionId }, { enabled: canRead });
  if (!canRead) return null;
  if (payments.isError) {
    return (
      <SectionError
        title="Payments"
        error={payments.error}
        onRetry={() => void payments.refetch()}
      />
    );
  }
  return (
    <InternalPanel label="Payments, for Finance and the Super Admin" testID="account-payments">
      {payments.isPending ? (
        <Skeleton className="h-16 w-full rounded-md" />
      ) : payments.items.length === 0 ? (
        <Text tone="muted">No payments recorded yet.</Text>
      ) : (
        <PaymentList payments={payments} />
      )}
    </InternalPanel>
  );
}
