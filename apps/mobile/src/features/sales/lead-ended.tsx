import type { LeadView } from "@ampm/core";
import { Callout } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { mergedInto } from "./sales.format";

/** They are a client now: the account is where the work goes on. */
function Joined({ accountId }: { readonly accountId: string }) {
  const link = usePageLink();
  return (
    <Callout
      kind="success"
      title="They’ve joined"
      action={{
        label: "Open the client account",
        ...link({ pathname: "/leads/accounts/[accountId]", params: { accountId } }),
      }}
    >
      Subscriptions, agreements and enquiries are on the client account.
    </Callout>
  );
}

/** Closed: why, or the lead it was merged into, where its history is now. */
function Closed({ lead }: { readonly lead: LeadView }) {
  const link = usePageLink();
  const originalId = mergedInto(lead);
  if (originalId === null) {
    return (
      <Callout kind="info" title="This lead is closed">
        {lead.closedReason ?? undefined}
      </Callout>
    );
  }
  return (
    <Callout
      kind="info"
      title="Merged into another lead"
      action={{
        label: "Open that lead",
        ...link({ pathname: "/leads/[id]", params: { id: originalId } }),
      }}
    >
      It was the same person. What happened here is on that lead now.
    </Callout>
  );
}

/**
 * Where a lead that has left the stages went: a client now, with the way to the account; one closed, with why; or one
 * merged, with the way to the lead it joined.
 *
 *   <LeadEnded lead={lead} />
 */
export function LeadEnded({ lead }: { readonly lead: LeadView }) {
  if (lead.status === "closed") return <Closed lead={lead} />;
  return lead.convertedAccountId ? <Joined accountId={lead.convertedAccountId} /> : null;
}
