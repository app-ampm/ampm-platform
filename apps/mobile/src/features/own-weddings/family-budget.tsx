import { useClientBudget, useClientPayments } from "@ampm/api-client";
import type { ClientBudget, FamilyPayments } from "@ampm/core";
import { EmptyState, Skeleton, Stack, Text } from "@ampm/ui";
import { View } from "react-native";

import { AskAboutMoney } from "./ask-about-money";
import { BudgetCategories } from "./budget-categories";
import { ClosingStatementCard } from "./closing-statement-card";
import { waitingPayment } from "./family-money";
import { MoneyOverview } from "./money-overview";
import { OwnWeddingError } from "./own-wedding-error";
import { PaymentCards } from "./payment-cards";
import { WaitingPaymentCard } from "./waiting-payment-card";

function BudgetLoading() {
  return (
    <Stack gap={3.5} testID="budget-loading" accessible accessibilityLabel="Loading your budget">
      <Skeleton className="h-40 w-full rounded-xl md:h-64 md:rounded-3xl" />
      <Skeleton className="h-96 w-full rounded-xl md:rounded-3xl" />
    </Stack>
  );
}

interface BudgetPageProps {
  readonly projectId: string;
  readonly budget: ClientBudget;
  readonly payments: FamilyPayments;
}

function BudgetPage({ projectId, budget, payments }: BudgetPageProps) {
  const { milestones, reference } = payments;
  const waiting = waitingPayment(milestones);
  return (
    <Stack gap={4} className="md:gap-5" testID="family-budget">
      <View className="gap-4 md:flex-row md:gap-5">
        <MoneyOverview budget={budget} payments={payments} />
        {waiting ? <WaitingPaymentCard milestone={waiting} reference={reference} /> : null}
      </View>
      <ClosingStatementCard projectId={projectId} />
      {budget.lines.length > 0 ? <BudgetCategories projectId={projectId} budget={budget} /> : null}
      {milestones.length > 0 ? (
        <Stack gap={3}>
          <Text variant="heading">Your payments</Text>
          <PaymentCards milestones={milestones} waitingId={waiting?.id} />
        </Stack>
      ) : null}
      <AskAboutMoney projectId={projectId} />
    </Stack>
  );
}

/**
 * The family's budget (CP-24, App-Budget and Portal-Budget, D-326): what is paid, due, approved and still open; the
 * payment that waits; where the money goes; and every payment. Only what AMPM shares with them is ever sent.
 *
 *   <FamilyBudget projectId={wedding.id} />
 */
export function FamilyBudget({ projectId }: { readonly projectId: string }) {
  const budget = useClientBudget(projectId);
  const payments = useClientPayments(projectId);
  if (budget.isPending || payments.isPending) return <BudgetLoading />;
  const failed = budget.isError ? budget : payments.isError ? payments : null;
  if (failed) return <OwnWeddingError error={failed.error} onRetry={() => void failed.refetch()} />;
  if (!budget.data || !payments.data) return null;
  if (budget.data.lines.length === 0 && payments.data.milestones.length === 0) {
    return (
      <EmptyState
        title="Your budget shows here once AMPM shares it"
        description="You’ll see what is planned, what you’ve approved, and each payment with its day."
        testID="budget-empty"
      />
    );
  }
  return <BudgetPage projectId={projectId} budget={budget.data} payments={payments.data} />;
}
