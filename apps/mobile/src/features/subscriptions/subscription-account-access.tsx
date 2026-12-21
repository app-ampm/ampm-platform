import type { useAccountStanding } from "@ampm/api-client";
import { SectionError, Skeleton } from "@ampm/ui";

import { AccountAccess } from "@/features/accounts/account-access";

export interface SubscriptionAccountAccessProps {
  readonly standing: ReturnType<typeof useAccountStanding>;
}

/**
 * Pausing the client's whole account, on the subscription's page (D-267): Finance may pause an account but
 * not open the client's page, and this is the page Finance does open. Shown to those who may pause.
 *
 *   {canPause ? <SubscriptionAccountAccess standing={standing} /> : null}
 */
export function SubscriptionAccountAccess({ standing }: SubscriptionAccountAccessProps) {
  if (standing.isPending) return <Skeleton className="h-40 w-full rounded-3xl" />;
  if (standing.isError) {
    return (
      <SectionError
        title="Signing in"
        error={standing.error}
        onRetry={() => void standing.refetch()}
      />
    );
  }
  return <AccountAccess account={standing.data} canPause />;
}
