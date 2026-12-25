import type { ReactNode } from "react";

import { useMe } from "@ampm/api-client";
import { EmptyState, QueryErrorState } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { RowsLoading } from "../admin/rows-loading";

export interface FinanceGateProps {
  /** Whether the person may read what clients owe. */
  readonly canRun: boolean;
  readonly children: ReactNode;
}

/**
 * What the plans' payments page says to whoever can't read it: still loading, signed out, or not their part of the work.
 *
 *   <FinanceGate canRun={canRun}><FinancePlans … /></FinanceGate>
 */
export function FinanceGate({ canRun, children }: FinanceGateProps) {
  const me = useMe();
  const goToSignIn = useGoToSignIn();
  if (me.isPending) return <RowsLoading testID="finance-me-loading" />;
  // A failed /me is a session or network problem, not a refusal: offer sign-in and retry.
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
  if (!canRun) {
    return (
      <EmptyState
        title="Not for your role"
        description="Payments are for Finance, Sales and the Super Admin."
        testID="finance-forbidden"
      />
    );
  }
  return children;
}
