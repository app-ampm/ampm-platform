import { useHotelProposals } from "@ampm/api-client";
import { clientAmount, formatNearDay, type HotelProposalClientView } from "@ampm/core";
import { formatMoney, ListItem } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { usePageLink } from "@/navigation/use-page-link";

import { versionTitle } from "./proposal.format";
import { versionHref } from "./proposal-versions";

/** The version the family said yes to, once the enquiry's proposals have loaded. */
export function useAcceptedProposal(enquiryId: string): HotelProposalClientView | undefined {
  const proposals = useHotelProposals(enquiryId);
  return proposals.data?.items.find(({ status }) => status === "accepted");
}

/** "Your papers" (ABooked): the proposal they said yes to, which opens as it stood that day. */
export function YourPapers({ enquiryId }: { readonly enquiryId: string }) {
  const link = usePageLink();
  const proposal = useAcceptedProposal(enquiryId);
  if (!proposal) return null;
  const { clientTotal, sharedAt, versionNumber } = proposal;
  const total = formatMoney(clientAmount(clientTotal.minor, clientTotal.currency)).text;
  const sent = sharedAt ? `Sent on ${formatNearDay(sharedAt, new Date())}` : null;
  return (
    <Panel title="Your papers" testID="your-papers">
      <RowList>
        <ListItem
          tone="plain"
          title={versionTitle(versionNumber)}
          subtitle={[total, sent].filter(Boolean).join(". ")}
          showChevron
          {...link(versionHref(proposal.id))}
          testID={`paper-${proposal.id}`}
        />
      </RowList>
    </Panel>
  );
}
