import type { ReactNode } from "react";

import { useMe } from "@ampm/api-client";
import { EmptyState, QueryErrorState } from "@ampm/ui";

import { TableLoading } from "@/features/hotels-admin/table-card";
import { WEDDINGS_OFF } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";

import { useReportPermissions, type ReportPermissions } from "./use-report-permissions";

export interface ReportsFrameProps {
  /** Whether what is asked for is among the person's reports. */
  readonly isTheirs: (permissions: ReportPermissions) => boolean;
  readonly children: (permissions: ReportPermissions) => ReactNode;
}

/**
 * The reports for whoever has them: while it is not known who asks, once their session has ended, with weddings
 * switched off, or for a role that has none, it says so instead.
 *
 *   <ReportsFrame isTheirs={({ runs }) => runs?.includes("answers") ?? false}>{() => …}</ReportsFrame>
 */
export function ReportsFrame({ isTheirs, children }: ReportsFrameProps) {
  const me = useMe();
  const goToSignIn = useGoToSignIn();
  const permissions = useReportPermissions();
  if (me.isError) {
    return (
      <QueryErrorState
        error={me.error}
        onRetry={() => void me.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see the reports" }}
      />
    );
  }
  if (permissions.isOff) return <EmptyState {...WEDDINGS_OFF} testID="reports-off" />;
  if (permissions.runs === undefined) return <TableLoading testID="reports-loading" />;
  if (!isTheirs(permissions)) {
    return (
      <EmptyState
        icon="lock"
        title="This isn’t part of your role"
        description="Ask a Super Admin if you need it."
        testID="reports-forbidden"
      />
    );
  }
  return children(permissions);
}
