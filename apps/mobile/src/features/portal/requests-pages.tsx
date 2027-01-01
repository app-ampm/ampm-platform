import type { ReactNode } from "react";

import { NewRequestScreen } from "@/features/requests/new-request-screen";
import { RequestScreen } from "@/features/requests/request-screen";
import type { AskAbout } from "@/features/requests/requests.format";
import { RequestsScreen } from "@/features/requests/requests-screen";

import { WeddingGate } from "./wedding-gate";

const TITLE = "Requests";

export interface RequestsPageProps {
  readonly tabBar?: ReactNode;
  /** The wedding the address names, whose other parts stand over the list. */
  readonly weddingId?: string | undefined;
}

/**
 * What the family has asked AMPM, `/portal/wedding/requests` (CP-36, D-320). Before there is a wedding it shows
 * what the Wedding tab shows, as the two pages under it do.
 *
 *   <RequestsPage weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function RequestsPage({ tabBar, weddingId }: RequestsPageProps) {
  return (
    <WeddingGate tabBar={tabBar} title={TITLE}>
      {(weddings) => <RequestsScreen weddings={weddings} weddingId={weddingId} tabBar={tabBar} />}
    </WeddingGate>
  );
}

/** The form a family asks with, `/portal/wedding/requests/new`. */
export function NewRequestPage({ about }: { readonly about: AskAbout }) {
  return (
    <WeddingGate title={TITLE}>
      {(weddings) => <NewRequestScreen weddings={weddings} about={about} />}
    </WeddingGate>
  );
}

/** One request, `/portal/wedding/requests/[requestId]` (CP-37). */
export function RequestPage({ requestId }: { readonly requestId: string }) {
  return (
    <WeddingGate title={TITLE}>
      {(weddings) => <RequestScreen requestId={requestId} hasMany={weddings.length > 1} />}
    </WeddingGate>
  );
}
