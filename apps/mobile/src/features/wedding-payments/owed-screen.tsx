import { use, type ReactNode } from "react";

import { useMe } from "@ampm/api-client";
import {
  EmptyState,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  useLayoutAt,
} from "@ampm/ui";

import { useFinanceHome } from "@/features/finance/use-finance-home";
import { ReportsDoor } from "@/features/reports/reports-door";
import { WEDDINGS_OFF } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";
import { TeamLookContext, useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { LatePaymentCard } from "./late-payment-card";
import { OwedClients } from "./owed-clients";
import { OwedFigures } from "./owed-figures";
import { OwedSuppliers } from "./owed-suppliers";
import { useOwedPermissions } from "./use-owed-permissions";

function OwedBody() {
  const me = useMe();
  const goToSignIn = useGoToSignIn();
  const { isOff, canOpen, readsClients, readsSuppliers } = useOwedPermissions();
  const isNewLook = use(TeamLookContext) !== null;
  const isPhone = !useLayoutAt("md");
  if (me.isPending) return <Skeleton className="h-72 w-full rounded-3xl" testID="owed-loading" />;
  if (me.isError) {
    return (
      <QueryErrorState
        error={me.error}
        onRetry={() => void me.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see the payments" }}
      />
    );
  }
  if (isOff) return <EmptyState {...WEDDINGS_OFF} testID="owed-off" />;
  if (!canOpen) return <EmptyState icon="lock" title="Payments aren’t part of your role" />;
  return (
    <Stack gap={isNewLook ? 8 : 4.5}>
      {isNewLook && isPhone && readsClients ? <LatePaymentCard /> : null}
      <OwedFigures readsClients={readsClients} readsSuppliers={readsSuppliers} />
      {readsClients ? <OwedClients /> : null}
      {readsSuppliers ? <OwedSuppliers /> : null}
    </Stack>
  );
}

/**
 * The payments of every wedding (Admin-Payments, TW-82, D-325): what clients owe AMPM and, for those who may
 * know, what AMPM owes hotels and vendors, what is late first. Someone on some weddings sees those alone.
 *
 *   <OwedScreen tabBar={<AppTabBar />} />
 */
export function OwedScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const { isWide } = useWindowClass();
  const isListed = useIsListed(isWide);
  const isNewLook = use(TeamLookContext) !== null;
  const home = useFinanceHome();
  const back = useBackTo(home);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          title="Wedding payments"
          subtitle="What’s coming in, and what’s to be paid"
          onBack={isListed ? undefined : back}
        />
      }
      testID="wedding-payments-all"
    >
      {/* A role without Finance's own screen, where a phone finds the reports, finds them here (D-342); the new menu lists them. */}
      {isNewLook || isWide || home === "/finance" ? null : <ReportsDoor />}
      <OwedBody />
    </Screen>
  );
}
