import { use, type ReactNode } from "react";

import { useMe } from "@ampm/api-client";
import { EmptyState, QueryErrorState, Screen, ScreenHeader, Skeleton } from "@ampm/ui";

import { useFinanceHome } from "@/features/finance/use-finance-home";
import { ReportsDoor } from "@/features/reports/reports-door";
import { WEDDINGS_OFF } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";
import { TeamLookContext, useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { OwedPage } from "./owed-page";
import { useOwedPermissions, type OwedPermissions } from "./use-owed-permissions";

/** Only what the reader finds on the page: whoever does not read what AMPM owes is not told that it is there. */
function subtitleOf({ readsClients, readsSuppliers }: OwedPermissions): string | undefined {
  if (readsClients && readsSuppliers) return "From families, and to hotels and vendors";
  if (readsClients) return "What families pay, over every wedding";
  return readsSuppliers ? "What we owe hotels and vendors" : undefined;
}

function OwedBody() {
  const me = useMe();
  const goToSignIn = useGoToSignIn();
  const { isOff, canOpen, readsClients, readsSuppliers } = useOwedPermissions();
  if (me.isPending) return <Skeleton className="h-72 w-full rounded-md" testID="owed-loading" />;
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
  return <OwedPage readsClients={readsClients} readsSuppliers={readsSuppliers} />;
}

/**
 * The payments of every wedding (ADue, TW-82, D-325): what clients owe AMPM and, for those who may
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
  const permissions = useOwedPermissions();
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          title="Wedding payments"
          subtitle={subtitleOf(permissions)}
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
