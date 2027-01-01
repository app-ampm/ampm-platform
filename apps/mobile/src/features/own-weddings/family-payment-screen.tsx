import { useRouter } from "expo-router";
import type { ReactNode } from "react";

import { useClientMilestone } from "@ampm/api-client";
import type { FamilyMilestonePage } from "@ampm/core";
import { QueryErrorState, Screen, ScreenHeader, Skeleton, Stack, useLayoutAt } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { FAMILY_PAYMENT_NOT_FOUND, isToPay, paymentAbout, payTitle } from "./family-payment.format";
import { PaymentInvoice, PaymentReceipts, PaymentStanding } from "./family-payment-parts";
import { OwnWeddingTabs } from "./own-wedding-tabs";
import { weddingBudgetHref } from "./own-wedding.format";
import { PayTo } from "./pay-to";
import { SayPaid } from "./say-paid";

const WEDDING_HOME = "/portal/wedding";

/** What it asks of them, over the parts of the wedding it is for, once that is known. */
function PaymentHeader({ page }: { readonly page: FamilyMilestonePage | undefined }) {
  const back = useBackTo(page ? weddingBudgetHref(page.wedding.id) : WEDDING_HOME);
  if (!page)
    return <ScreenHeader size="display" title="Your payment" onBack={back} backLabel="Budget" />;
  const { milestone, wedding } = page;
  return (
    <Stack gap={4} className="md:pb-2 lg:gap-6 lg:pb-4">
      <ScreenHeader
        size="display"
        title={isToPay(milestone) ? payTitle(milestone) : milestone.name}
        subtitle={paymentAbout(milestone, new Date())}
        onBack={back}
        backLabel="Budget"
      />
      <OwnWeddingTabs projectId={wedding.id} section="budget" onReselect={back} />
    </Stack>
  );
}

function PaymentLoading() {
  return (
    <Stack gap={5} testID="payment-loading" accessible accessibilityLabel="Loading">
      <Skeleton className="h-56 w-full rounded-md" />
      <Skeleton className="h-40 w-full rounded-md" />
    </Stack>
  );
}

/** Its papers, beside how to pay it; where there are none yet, how it stands alone. */
function PaymentPage({ page }: { readonly page: FamilyMilestonePage }) {
  const { milestone } = page;
  const waits = isToPay(milestone);
  const hasPapers = milestone.invoice !== null || milestone.payments.length > 0;
  const standing = <PaymentStanding milestone={milestone} />;
  const isBeside = !waits && hasPapers;
  return (
    <PageColumns
      isSideFirst
      main={
        <>
          {isBeside ? null : standing}
          <PaymentInvoice milestone={milestone} />
          <PaymentReceipts milestone={milestone} />
        </>
      }
      side={
        milestone.status === "invoiced" || isBeside ? (
          <>
            {isBeside ? standing : null}
            <PayTo page={page} />
          </>
        ) : null
      }
    />
  );
}

export interface FamilyPaymentScreenProps {
  readonly milestoneId: string;
  readonly tabBar?: ReactNode;
}

/**
 * One payment for the family's wedding, which every notice about it opens (CP-25, APayment, D-325): how much, by when, the
 * invoice once AMPM has sent it, where and how to pay it by bank transfer, and what they have paid. A phone keeps
 * "I’ve paid" at the page's foot, in place of the menu while it waits.
 *
 *   <FamilyPaymentScreen milestoneId={milestoneId} tabBar={<AppTabBar />} />
 */
export function FamilyPaymentScreen({ milestoneId, tabBar }: FamilyPaymentScreenProps) {
  const page = useClientMilestone(milestoneId);
  const goToSignIn = useGoToSignIn();
  const router = useRouter();
  const isPhone = !useLayoutAt("md");
  const { milestone, reference } = page.data ?? {};
  const foot =
    isPhone && milestone && reference && isToPay(milestone) ? (
      <SayPaid milestone={milestone} reference={reference} look="main" />
    ) : undefined;
  return (
    <Screen
      width="split"
      // The one thing to do takes the menu's place, as a phone has room for one bar.
      tabBar={foot ? undefined : tabBar}
      header={<PaymentHeader page={page.data} />}
      footer={foot}
      testID="family-payment"
    >
      {page.isPending ? (
        <PaymentLoading />
      ) : page.isError ? (
        <QueryErrorState
          error={page.error}
          onRetry={() => void page.refetch()}
          onSignIn={goToSignIn}
          notFound={{
            ...FAMILY_PAYMENT_NOT_FOUND,
            action: { label: "See your wedding", onPress: () => router.replace(WEDDING_HOME) },
          }}
        />
      ) : (
        <PaymentPage page={page.data} />
      )}
    </Screen>
  );
}
