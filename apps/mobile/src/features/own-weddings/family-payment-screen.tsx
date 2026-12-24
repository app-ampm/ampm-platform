import { useRouter } from "expo-router";
import type { ReactNode } from "react";

import { useClientMilestone } from "@ampm/api-client";
import type { FamilyMilestonePage } from "@ampm/core";
import { QueryErrorState, Screen, ScreenHeader, Skeleton, Stack } from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { FAMILY_PAYMENT_NOT_FOUND, whichPart } from "./family-payment.format";
import { PaymentInvoice, PaymentReceipts, PaymentStanding } from "./family-payment-parts";
import { weddingBudgetHref } from "./own-wedding.format";
import { PayTo } from "./pay-to";

const WEDDING_HOME = "/portal/wedding";

function PaymentHeader({ page }: { readonly page: FamilyMilestonePage | undefined }) {
  const { isWide } = useWindowClass();
  const back = useBackTo(page ? weddingBudgetHref(page.wedding.id) : WEDDING_HOME);
  const title = page?.milestone.name ?? "Your payment";
  const subtitle = page ? whichPart(page.milestone) : undefined;
  if (!isWide) return <ScreenHeader title={title} subtitle={subtitle} onBack={back} />;
  return (
    <Stack gap={2}>
      <BackLink label="Back" onPress={back} testID="payment-back" />
      <ScreenHeader size="display" title={title} subtitle={subtitle} />
    </Stack>
  );
}

function PaymentLoading() {
  return (
    <Stack gap={4.5} testID="payment-loading" accessible accessibilityLabel="Loading">
      <Skeleton className="h-56 w-full rounded-3xl" />
      <Skeleton className="h-40 w-full rounded-3xl" />
    </Stack>
  );
}

export interface FamilyPaymentScreenProps {
  readonly milestoneId: string;
  readonly tabBar?: ReactNode;
}

/**
 * One payment for the family's wedding, which every notice about it opens (CP-25, D-325): how much, by when, the
 * invoice once AMPM has sent it, where and how to pay it by bank transfer, and what they have paid.
 *
 *   <FamilyPaymentScreen milestoneId={milestoneId} tabBar={<AppTabBar />} />
 */
export function FamilyPaymentScreen({ milestoneId, tabBar }: FamilyPaymentScreenProps) {
  const page = useClientMilestone(milestoneId);
  const goToSignIn = useGoToSignIn();
  const router = useRouter();
  return (
    <Screen
      width="content"
      tabBar={tabBar}
      header={<PaymentHeader page={page.data} />}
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
        <Stack gap={4.5}>
          <PaymentStanding milestone={page.data.milestone} reference={page.data.reference} />
          <PayTo page={page.data} />
          <PaymentInvoice milestone={page.data.milestone} />
          <PaymentReceipts milestone={page.data.milestone} />
        </Stack>
      )}
    </Screen>
  );
}
