import type { ReactNode } from "react";

import { useStaffProposals } from "@ampm/api-client";
import type { HotelEnquiryStaffView, HotelProposalInternalView } from "@ampm/core";
import { Button, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { usePageLink } from "@/navigation/use-page-link";

import { newestVersion } from "./consultancy-admin.format";
import { EnquiryFamilyAnswer } from "./enquiry-family-answer";
import { isProposalToWrite, nextStep } from "./enquiry-next-step";
import { EnquiryStatusActions } from "./enquiry-status-actions";
import { proposalEditorHref } from "./queue-filter";
import { ReviseProposalButton } from "./revise-proposal-button";
import { SendProposalButton } from "./send-proposal-button";
import { useEnquiryMoves } from "./use-can-work-enquiry";
import { useProposalAccess } from "./use-record-access";

type Enquiry = Pick<
  HotelEnquiryStaffView,
  "id" | "projectId" | "status" | "outcome" | "latestProposal"
>;

export interface EnquiryNextCardProps {
  readonly enquiry: Enquiry;
  /** What the buttons call the client: "Ananya". */
  readonly callName: string;
  /** Opens the booking, where the next step's work sometimes is. */
  readonly onOpenBooking: () => void;
}

/** Whether the next step is one the reader can't take: nothing to move it on to, while it is still under way. */
function useIsHotelTeamsStep(enquiry: Enquiry): boolean {
  const moves = useEnquiryMoves(enquiry);
  if (enquiry.status === "closed") return false;
  // A confirmed one moves nowhere but to its end: its milestones are kept by whoever may close it.
  if (enquiry.status === "confirmed") return moves.length === 0;
  return moves.every((to) => to === "closed");
}

interface SendProps extends Pick<EnquiryNextCardProps, "enquiry" | "callName"> {
  readonly proposal: HotelProposalInternalView;
}

/** Sends the draft, with the word that what it costs AMPM does not go with it. */
function SendLead({ proposal, enquiry, callName }: SendProps) {
  return (
    <Stack gap={2}>
      <SendProposalButton
        proposal={proposal}
        enquiryId={enquiry.id}
        projectId={enquiry.projectId}
        callName={callName}
        className="self-stretch"
      />
      {proposal.internalTotal ? (
        <Text tone="muted" align="center" className="text-sm">
          Our cost never leaves this screen.
        </Text>
      ) : null}
    </Stack>
  );
}

/**
 * The one thing the proposal needs, by who may do it: a draft is sent, a sent one revised, and one is written once the
 * hotel has quoted. Null where none of them applies.
 */
function useProposalLead({
  enquiry,
  callName,
}: Pick<EnquiryNextCardProps, "enquiry" | "callName">): ReactNode {
  const link = usePageLink();
  const { canCreate, canSend } = useProposalAccess();
  const proposal = newestVersion(useStaffProposals(enquiry.id).data?.items ?? []);
  if (proposal?.status === "draft")
    return canSend ? <SendLead proposal={proposal} enquiry={enquiry} callName={callName} /> : null;
  if (!canCreate) return null;
  if (proposal?.status === "shared" || proposal?.status === "revision_requested")
    return <ReviseProposalButton proposal={proposal} enquiryId={enquiry.id} />;
  if (!isProposalToWrite(enquiry)) return null;
  return (
    <Button size="lg" fullWidth {...link(proposalEditorHref(enquiry.id))}>
      {proposal ? "Draft a new proposal" : "Draft a proposal"}
    </Button>
  );
}

/** Whether the proposal asks more of the team now: its button is then the card's main one. */
function isProposalNext({ latestProposal }: Pick<Enquiry, "latestProposal">): boolean {
  return latestProposal?.status === "draft" || latestProposal?.status === "revision_requested";
}

/**
 * The one next step of a request (ARequestTeam's "Ready for a proposal?"), on ivory while it is AMPM's and the reader's to
 * take, with the buttons that take it; on a quiet panel while the hotel or the client has it. For a reader who can't
 * move it on from here the step is named as the hotel team's, so it asks nothing of them: a role that only reads
 * requests, and a Super Admin or a Project Manager at the steps the server keeps for the Hotel team.
 *
 *   <EnquiryNextCard enquiry={enquiry} callName="Ananya" onOpenBooking={openBooking} />
 */
export function EnquiryNextCard({ enquiry, callName, onOpenBooking }: EnquiryNextCardProps) {
  const { title, detail, tab, isOurs } = nextStep(enquiry);
  const isTheirs = useIsHotelTeamsStep(enquiry);
  const lead = useProposalLead({ enquiry, callName });
  const isIvory = isOurs && !isTheirs;
  const isInBooking = tab === "booking";
  return (
    <Panel title={title} tone={isIvory ? "ivory" : "night"} testID="enquiry-next-step">
      <Stack gap={1}>
        {isTheirs ? <Text tone="muted">Next, for the hotel team</Text> : null}
        <Text>{detail}</Text>
      </Stack>
      {enquiry.projectId && enquiry.latestProposal ? (
        <EnquiryFamilyAnswer proposalId={enquiry.latestProposal.id} />
      ) : null}
      <Stack gap={5} className="pt-2">
        {lead}
        {isInBooking ? (
          <Button
            variant={isIvory ? "primary" : "secondary"}
            size={isIvory ? "lg" : "md"}
            fullWidth={isIvory}
            onPress={onOpenBooking}
          >
            Go to booking
          </Button>
        ) : null}
        <EnquiryStatusActions
          enquiry={enquiry}
          isLead={isIvory && lead === null && !isInBooking && !isProposalNext(enquiry)}
        />
      </Stack>
    </Panel>
  );
}
