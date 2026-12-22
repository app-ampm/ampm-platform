import { useState, type ReactNode } from "react";
import type { Href } from "expo-router";

import {
  useAccount,
  useAccountStanding,
  usePlans,
  useStaffAccess,
  useSubscription,
} from "@ampm/api-client";
import type { SubscriptionView } from "@ampm/core";
import { Columns, QueryErrorState, Screen, Skeleton, Stack } from "@ampm/ui";

import { AccountPayments } from "@/features/accounts/account-payments";
import { RecordPaymentSheet } from "@/features/accounts/record-payment-sheet";
import { useCanPauseAccount } from "@/features/accounts/use-can-pause-account";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { SubscriptionAccountAccess } from "./subscription-account-access";
import { useSubscriptionActions, type SubscriptionActions } from "./subscription-actions";
import { SubscriptionChangeSheet, type SubscriptionChange } from "./subscription-change-sheet";
import { SubscriptionFacts } from "./subscription-facts";
import { SubscriptionHeader } from "./subscription-header";
import { SubscriptionHistory } from "./subscription-history";

function DetailLoading() {
  return (
    <Stack gap={4.5} testID="subscription-detail-loading">
      <Skeleton className="h-72 w-full rounded-3xl" />
      <Skeleton className="h-40 w-full rounded-3xl" />
    </Stack>
  );
}

interface ContentProps {
  readonly subscription: SubscriptionView;
  readonly actions: SubscriptionActions;
  readonly onChange: (change: SubscriptionChange) => void;
}

/**
 * The loaded subscription: its dates and history, beside its payments and whether the client may sign in
 * at all (Finance and the Super Admin).
 */
function DetailContent({ subscription, actions, onChange }: ContentProps) {
  const plans = usePlans();
  const plan = plans.data?.items.find((item) => item.id === subscription.planId);
  const canPause = useCanPauseAccount();
  const standing = useAccountStanding(subscription.accountId, { enabled: canPause });
  return (
    <Columns ratios={[2, 1]} gap={4.5} align="start" testID="subscription-columns">
      <Stack key="main" gap={4.5}>
        <SubscriptionFacts
          subscription={subscription}
          plan={plan}
          actions={actions}
          onChange={onChange}
        />
        <SubscriptionHistory subscriptionId={subscription.id} />
      </Stack>
      <Stack key="side" gap={4.5}>
        <AccountPayments accountId={subscription.accountId} subscriptionId={subscription.id} />
        {canPause ? <SubscriptionAccountAccess standing={standing} /> : null}
      </Stack>
    </Columns>
  );
}

function DetailBody({
  subscription,
  ...content
}: Omit<ContentProps, "subscription"> & {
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
  return <DetailContent subscription={subscription.data} {...content} />;
}

/** The client's name for the header: from the client, or for Finance, who may not open it, its standing. */
function useAccountName(accountId: string | undefined): string | undefined {
  const canRead = useStaffAccess().holds("crm.accounts.read");
  const account = useAccount(accountId ?? "", { enabled: canRead && accountId !== undefined });
  const standing = useAccountStanding(accountId ?? "", { enabled: useCanPauseAccount() });
  return canRead ? account.data?.name : standing.data?.name;
}

/** The plan's name for the header, from the plan catalogue. */
function usePlanName(planId: string | undefined): string | undefined {
  const plans = usePlans();
  return plans.data?.items.find((plan) => plan.id === planId)?.name;
}

/** The account the subscription belongs to, or every account until it is known. */
function accountHref(accountId: string | undefined): Href {
  return accountId
    ? { pathname: "/leads/accounts/[accountId]", params: { accountId } }
    : "/leads/accounts";
}

export interface SubscriptionDetailScreenProps {
  readonly subscriptionId: string;
  readonly tabBar?: ReactNode;
}

/**
 * One subscription (TW-14, W3 slice 3c, D-216): its plan and status with what the client sees, its
 * term and how it was paid, its history with who changed it and why, and its payments for Finance and
 * the Super Admin. What the reader may do is decided as the server decides: record a manual payment,
 * pause and resume (SA, FA), cancel (SA, SM), add days (SA). The Super Admin and Finance also pause the
 * client's whole account from here (D-267).
 *
 *   <SubscriptionDetailScreen subscriptionId={id} tabBar={<AppTabBar />} />
 */
export function SubscriptionDetailScreen({
  subscriptionId,
  tabBar,
}: SubscriptionDetailScreenProps) {
  const subscription = useSubscription(subscriptionId);
  const back = useBackTo(accountHref(subscription.data?.accountId));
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
          onResume={() => setChange("resume")}
          onBack={back}
        />
      }
    >
      <DetailBody subscription={subscription} actions={actions} onChange={setChange} />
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
