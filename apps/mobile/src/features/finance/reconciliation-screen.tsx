import { useState, type ReactNode } from "react";
import { useRouter } from "expo-router";

import { useMe, useRunReconciliation, useStaffAccess } from "@ampm/api-client";
import { isAppError, type ReconciliationItemView } from "@ampm/core";
import {
  Button,
  EmptyState,
  InternalPanel,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Stack,
  useToast,
} from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { useIsListed } from "@/navigation/team-look";
import { useWindowClass } from "@/navigation/use-window-class";

import { RowsLoading } from "../admin/rows-loading";
import { ReconciliationFilters, TO_LOOK_AT } from "./reconciliation-filters";
import { ReconciliationItems } from "./reconciliation-items";
import { ReconciliationSheet } from "./reconciliation-sheet";
import { ReconciliationSummary } from "./reconciliation-summary";
import { runToast } from "./reconciliation.format";

const READ_PERMISSION = "crm.payments.read";
const RESOLVE_PERMISSION = "crm.payments_inbound.update";

/** The page's one gold button. */
function RunNow() {
  const toast = useToast();
  const run = useRunReconciliation();
  return (
    <Button
      icon="refresh"
      loading={run.isPending}
      onPress={() =>
        run.mutate(undefined, {
          onSuccess: (result) => toast.show({ title: runToast(result), tone: "success" }),
          onError: (error) =>
            toast.show({
              title: isAppError(error) ? error.message : "We couldn’t check the payments",
              tone: "danger",
            }),
        })
      }
      testID="recon-run"
    >
      Check now
    </Button>
  );
}

function ReconciliationBody({ canResolve }: { readonly canResolve: boolean }) {
  const [ask, setAsk] = useState(TO_LOOK_AT);
  const [opened, setOpened] = useState<ReconciliationItemView | null>(null);
  return (
    <Stack gap={8}>
      <ReconciliationSummary />
      <Stack gap={4}>
        <ReconciliationFilters value={ask} onChange={setAsk} />
        <InternalPanel look="page" testID="recon-items">
          <ReconciliationItems ask={ask} onOpen={setOpened} />
        </InternalPanel>
      </Stack>
      <ReconciliationSheet item={opened} canResolve={canResolve} onClose={() => setOpened(null)} />
    </Stack>
  );
}

/** Who is asking: loading, signed out, not Finance, or the page itself. */
function Gate({
  canRead,
  canResolve,
}: {
  readonly canRead: boolean;
  readonly canResolve: boolean;
}) {
  const me = useMe();
  const goToSignIn = useGoToSignIn();
  if (me.isPending) return <RowsLoading testID="recon-me-loading" />;
  if (me.isError) {
    return (
      <QueryErrorState
        error={me.error}
        onRetry={() => void me.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to check the payments" }}
      />
    );
  }
  if (!canRead) {
    return (
      <EmptyState
        title="Not for your role"
        description="Checking payments is for Finance and the Super Admin."
        testID="recon-forbidden"
      />
    );
  }
  return <ReconciliationBody canResolve={canResolve} />;
}

export interface ReconciliationScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * Check against the bank (TW-80, W7 slice 7e-1, D-239): what the payment company sent to the bank beside
 * AMPM's payments. A daily job reads its report; this page shows what does not agree (money AMPM has no
 * payment for, an amount that differs, a payment that never arrived), and Finance marks each as sorted
 * with a note. Finance and the Super Admin only; the server refuses anyone else.
 *
 *   <ReconciliationScreen tabBar={<AppTabBar />} />
 */
export function ReconciliationScreen({ tabBar }: ReconciliationScreenProps) {
  const router = useRouter();
  const isListed = useIsListed(useWindowClass().isRailExpanded);
  const access = useStaffAccess();
  const canRead = access.holds(READ_PERMISSION);
  const canResolve = access.holds(RESOLVE_PERMISSION);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          title="Check against the bank"
          subtitle="What the payment company sent to the bank, beside what AMPM has"
          onBack={isListed ? undefined : () => router.navigate("/finance")}
          backLabel="Payments"
          actions={canRead && canResolve ? <RunNow /> : undefined}
          testID="recon-header"
        />
      }
    >
      <Gate canRead={canRead} canResolve={canResolve} />
    </Screen>
  );
}
