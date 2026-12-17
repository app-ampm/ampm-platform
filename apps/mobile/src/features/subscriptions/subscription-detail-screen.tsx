import { useState, type ReactNode } from "react";
import { useRouter } from "expo-router";

import { useAccount, usePlans, useStaffAccess, useSubscription } from "@ampm/api-client";
import type { SubscriptionView } from "@ampm/core";
import { Columns, QueryErrorState, Screen, Skeleton, Stack } from "@ampm/ui";

import { AccountPayments } from "@/features/accounts/account-payments";
import { RecordPaymentSheet } from "@/features/accounts/record-payment-sheet";
import { useGoToSignIn } from "@/navigation/sign-in";

import { useSubscriptionActions } from "./subscription-actions";
import { SubscriptionChangeSheet, type SubscriptionChange } from "./subscription-change-sheet";
import { SubscriptionFacts } from "./subscription-facts";
import { SubscriptionHeader } from "./subscription-header";
import { SubscriptionHistory } from "./subscription-history";

function DetailLoading() {
  return (
    <Stack gap={4} testID="subscription-detail-loading">
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-20 w-full" />
    </Stack>
  );
}

/** The loaded subscription: its details and history, beside its payments (Finance and the Super Admin). */
function DetailContent({ subscription }: { readonly subscription: SubscriptionView }) {
  const plans = usePlans();
  const plan = plans.data?.items.find((item) => item.id === subscription.planId);
  return (
    <Columns ratios={[1.3, 1]} gap={6} align="start" testID="subscription-columns">
      <Stack key="main" gap={6}>
        <SubscriptionFacts subscription={subscription} plan={plan} />
        <SubscriptionHistory subscriptionId={subscription.id} />
      </Stack>
      <Stack key="side" gap={6}>
        <AccountPayments accountId={subscription.accountId} subscriptionId={subscription.id} />
      </Stack>
    </Columns>
  );
}

function DetailBody({
  subscription,
}: {
  readonly subscription: ReturnType<typeof useSubscription>;
}) {
  const goToSignIn = useGoToSignIn();
  if (subscription.isPending) return <DetailLoading />;
  if (subscription.isError) {
    return (
      <QueryErrorState
        error={subscription.error}
        onRetry={() => void subscription.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to view this subscription",
          description: "Your session has ended. Sign in again to continue.",
        }}
        notFound={{ title: "Subscription not found", description: "It may have been removed." }}
      />
    );
  }
  return <DetailContent subscription={subscription.data} />;
}

/** The client's name for the header, read only by a role that may open the client. */
function useAccountName(accountId: string | undefined): string | undefined {
  const canRead = useStaffAccess().holds("crm.accounts.read");
  const account = useAccount(accountId ?? "", { enabled: canRead && accountId !== undefined });
  return canRead ? account.data?.name : undefined;
}

/** The plan's name for the header, from the plan catalogue. */
function usePlanName(planId: string | undefined): string | undefined {
  const plans = usePlans();
  return plans.data?.items.find((plan) => plan.id === planId)?.name;
}

export interface SubscriptionDetailScreenProps {
  readonly subscriptionId: string;
  readonly tabBar?: ReactNode;
}

/**
 * One subscription (TW-14, W3 slice 3c, D-216): its plan and status with what the client sees, its
 * term and how it was activated, its history with who changed it and why, and its payments for Finance
 * and the Super Admin. The header carries what the reader may do, decided as the server decides:
 * record a manual payment, pause and resume (SA, FA), cancel (SA, SM), extend (SA).
 *
 *   <SubscriptionDetailScreen subscriptionId={id} tabBar={<AppTabBar />} />
 */
export function SubscriptionDetailScreen({
  subscriptionId,
  tabBar,
}: SubscriptionDetailScreenProps) {
  const router = useRouter();
  const subscription = useSubscription(subscriptionId);
  const planName = usePlanName(subscription.data?.planId);
  const actions = useSubscriptionActions(subscription.data);
  const accountName = useAccountName(subscription.data?.accountId);
  const [change, setChange] = useState<SubscriptionChange | null>(null);
  const [paying, setPaying] = useState(false);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <SubscriptionHeader
          subscription={subscription.data}
          planName={planName}
          accountName={accountName}
          actions={actions}
          onRecordPayment={() => setPaying(true)}
          onChange={setChange}
          onBack={() => router.back()}
        />
      }
    >
      <DetailBody subscription={subscription} />
      <SubscriptionChangeSheet
        subscriptionId={subscriptionId}
        change={change}
        onClose={() => setChange(null)}
      />
      <RecordPaymentSheet
        subscriptionId={paying ? subscriptionId : null}
        onClose={() => setPaying(false)}
      />
    </Screen>
  );
}
