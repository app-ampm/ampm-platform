import type { ReactNode } from "react";

import { ApprovalsScreen } from "@/features/approvals/approvals-screen";
import { DecidedScreen } from "@/features/approvals/decided-screen";

import { WeddingGate } from "./wedding-gate";

export interface ApprovalsTabProps {
  /** What they have decided already, a page of its own on a phone. */
  readonly isDecided?: boolean | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * The Approvals tab, `/portal/approvals`: what AMPM asked the wedding's family to decide (CP-35, D-318).
 * Before there is a wedding it shows what the Wedding tab shows.
 *
 *   <ApprovalsTab tabBar={<AppTabBar />} />
 */
export function ApprovalsTab({ isDecided = false, tabBar }: ApprovalsTabProps) {
  const Page = isDecided ? DecidedScreen : ApprovalsScreen;
  return (
    <WeddingGate tabBar={tabBar} title="Approvals">
      {(weddings) => <Page hasMany={weddings.length > 1} tabBar={tabBar} />}
    </WeddingGate>
  );
}
