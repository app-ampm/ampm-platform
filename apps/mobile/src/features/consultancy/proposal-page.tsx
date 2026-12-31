import type { ReactNode } from "react";

import type { HotelEnquiryClientDetailView, HotelProposalClientView } from "@ampm/core";
import { Screen, useLayoutAt } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import type { WeddingStop } from "@/features/own-weddings/wedding-stop";

import { EnquiryAbout } from "./enquiry-about";
import { EnquiryActivity } from "./enquiry-activity";
import { EnquiryAgreement } from "./enquiry-agreement";
import { EnquiryMessage } from "./enquiry-message";
import { EnquiryWithdraw } from "./enquiry-withdraw";
import { ProposalDecision } from "./proposal-decision";
import { ProposalPaper } from "./proposal-paper";
import { ProposalThread } from "./proposal-thread";
import { OtherVersions, ProposalChanges } from "./proposal-versions";
import { isThreadOpen } from "./proposal.format";
import { ReadOnlyNote } from "./read-only-note";
import { VisitsSection } from "./visits-section";
import { useCanAnswer } from "./use-proposal-answering";

export interface ProposalPageProps {
  readonly header: ReactNode;
  readonly proposal: HotelProposalClientView;
  /** Every version AMPM has shared on the enquiry, this one with them. */
  readonly versions: readonly HotelProposalClientView[];
  /** The enquiry it answers; undefined until it has loaded, on the version's own page. */
  readonly enquiry: HotelEnquiryClientDetailView | undefined;
  /** Left out where the note can only be read. */
  readonly onEditNote?: (() => void) | undefined;
  /** It can be read, not changed: its wedding is on hold (D-307), or the plan it came with has ended (D-310). */
  readonly isReadOnly: boolean;
  /** The wedding's reason, where that is what stops it. */
  readonly stop: WeddingStop | null;
}

/** What AMPM last said of it, which a phone has before the price. */
function Message({ enquiry }: Pick<ProposalPageProps, "enquiry">) {
  return enquiry ? <EnquiryMessage enquiryId={enquiry.id} events={enquiry.events} /> : null;
}

/** What is told, asked and followed, beside the price. */
function Records({ proposal, versions, enquiry, onEditNote, isReadOnly }: ProposalPageProps) {
  return (
    <>
      <ProposalChanges proposal={proposal} versions={versions} />
      <ProposalThread
        proposalId={proposal.id}
        side="client"
        isOpen={isThreadOpen(proposal.status) && !isReadOnly}
        closedNote={isReadOnly ? "You can’t add a comment just now." : undefined}
      />
      <VisitsSection enquiryId={proposal.enquiryId} isReadOnly={isReadOnly} />
      {enquiry ? <EnquiryAbout enquiry={enquiry} onEditNote={onEditNote} /> : null}
      {enquiry ? <EnquiryActivity events={enquiry.events} /> : null}
    </>
  );
}

/**
 * A proposal and the answer to it (AProposal, CP-09 and CP-10): what AMPM says of it, what changed, the comments and
 * what was asked for, beside the ivory card with the price and the answer. On a phone the price comes first, and the
 * answer stays at the page's foot.
 */
export function ProposalPage(props: ProposalPageProps) {
  const { header, proposal, versions, enquiry, isReadOnly, stop } = props;
  const isStacked = !useLayoutAt("lg");
  const isPhone = !useLayoutAt("md");
  const canAnswer = useCanAnswer(proposal, isReadOnly);
  return (
    <Screen
      width="wide"
      header={header}
      footer={isPhone && canAnswer ? <ProposalDecision proposal={proposal} isAtFoot /> : undefined}
    >
      <ReadOnlyNote stop={stop} />
      {isStacked ? <Message enquiry={enquiry} /> : null}
      <PageColumns
        ratio={1}
        isSideFirst
        main={
          <>
            {isStacked ? null : <Message enquiry={enquiry} />}
            <Records {...props} />
          </>
        }
        side={
          <>
            <ProposalPaper proposal={proposal} isReadOnly={isReadOnly} />
            <EnquiryAgreement enquiryId={proposal.enquiryId} />
          </>
        }
        foot={
          <>
            <OtherVersions proposal={proposal} versions={versions} />
            {enquiry && !isReadOnly ? <EnquiryWithdraw enquiry={enquiry} /> : null}
          </>
        }
      />
    </Screen>
  );
}
