import { useClientBudget, useClientPayments } from "@ampm/api-client";
import type { ClientBudget, FamilyPayments } from "@ampm/core";
import { EmptyState, Skeleton, Stack, useLayoutAt } from "@ampm/ui";
import { View } from "react-native";

import { PageColumns } from "@/components/page-columns";

import { AskAboutMoney } from "./ask-about-money";
import { BudgetBar } from "./budget-bar";
import { BudgetCategories } from "./budget-categories";
import { BudgetPayments } from "./budget-payments";
import { BudgetPlan } from "./budget-plan";
import { ClosingStatementCard } from "./closing-statement-card";
import { waitingPayment } from "./family-money";
import { GetStatement } from "./get-statement";
import { OwnWeddingError } from "./own-wedding-error";
import { WaitingPaymentCard } from "./waiting-payment-card";

function BudgetLoading() {
  return (
    <Stack gap={8} testID="budget-loading" accessible accessibilityLabel="Loading your budget">
      <Skeleton className="h-20 w-full rounded-md" />
      <Skeleton className="h-96 w-full rounded-md" />
    </Stack>
  );
}

interface BudgetPageProps {
  readonly projectId: string;
  readonly budget: ClientBudget;
  readonly payments: FamilyPayments;
}

/** What is asked of them, every payment, and the papers of it. */
function MoneySide({ projectId, budget, payments: { milestones, reference } }: BudgetPageProps) {
  const waiting = waitingPayment(milestones);
  return (
    <>
      {waiting ? <WaitingPaymentCard milestone={waiting} reference={reference} /> : null}
      <ClosingStatementCard projectId={projectId} />
      <BudgetPayments milestones={milestones} />
      {budget.lines.length > 0 ? <GetStatement projectId={projectId} /> : null}
    </>
  );
}

/** The bar over everything on a phone, where what is asked of them comes before where the money goes (AmBudget). */
function BudgetPage(props: BudgetPageProps) {
  const { projectId, budget, payments } = props;
  const isDesk = useLayoutAt("lg");
  const bar = <BudgetBar budget={budget} payments={payments} />;
  return (
    <View className="gap-9" testID="family-budget">
      {isDesk ? null : bar}
      <PageColumns
        isSideFirst
        main={
          <>
            {isDesk ? bar : null}
            <BudgetPlan budget={budget} />
            {budget.lines.length > 0 ? (
              <BudgetCategories projectId={projectId} budget={budget} />
            ) : null}
          </>
        }
        side={<MoneySide {...props} />}
        foot={<AskAboutMoney projectId={projectId} />}
      />
    </View>
  );
}

/**
 * The family's budget (CP-24, ABudget, D-326): what is paid, due, approved and still open; the payment that waits; the
 * whole as a floor plan with the list under it; and every payment. Only what AMPM shares with them is ever sent.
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
