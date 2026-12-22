import { useStaffAccess } from "@ampm/api-client";
import type { StaffDashboard } from "@ampm/core";
import { Button } from "@ampm/ui";

import { ActionBanner } from "@/components/action-banner";
import { usePageLink } from "@/navigation/use-page-link";

import { oldRatesTitle } from "./hotels-list.format";

export interface OldRatesBannerProps {
  /** The dashboard's hotel count; null or undefined when the reader's dashboard has none. */
  readonly counts: StaffDashboard["hotels"] | undefined;
  /** Narrows the list to the hotels with old rates, for a reader who records no checks. */
  readonly onShow: () => void;
}

/**
 * The hotels page's one thing to do now (Admin-Hotels): how many active hotels have old rates, and the way
 * to check them, or to see them for a role that records no checks. Nothing old, no band.
 *
 *   <OldRatesBanner counts={dashboard.data?.hotels} onShow={() => setFreshness("stale")} />
 */
export function OldRatesBanner({ counts, onShow }: OldRatesBannerProps) {
  const link = usePageLink();
  const canCheck = useStaffAccess().can("hotels.verifications.create");
  if (!counts || counts.staleRates === 0) return null;
  return (
    <ActionBanner
      icon="history"
      title={oldRatesTitle(counts.staleRates, counts.maxAgeDays)}
      action={
        <Button
          variant="ink"
          {...(canCheck ? link("/hotels-admin/verifications") : { onPress: onShow })}
          testID="hotels-old-rates-open"
        >
          {canCheck ? "Check them" : "See them"}
        </Button>
      }
      testID="hotels-old-rates"
    >
      Ask the hotel for its rates now, then record the check.
    </ActionBanner>
  );
}
