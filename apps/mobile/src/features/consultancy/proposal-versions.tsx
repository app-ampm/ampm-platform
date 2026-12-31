import { useClientApprovals, useHotelEnquiry } from "@ampm/api-client";
import type { ClientApproval, HotelProposalClientView } from "@ampm/core";
import { Link, Section } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { othersTurn } from "@/features/approvals/approvals.format";
import { versionStory } from "@/features/approvals/decided.format";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { VersionTimeline } from "@/features/approvals/version-timeline";
import { usePageLink } from "@/navigation/use-page-link";

import { proposalBadge, proposalDates } from "./consultancy.format";
import { versionsNewestFirst } from "./proposal.format";
import { changesTitle, proposalChanges, versionBefore } from "./version-difference.format";

export interface ProposalVersionsProps {
  readonly proposal: HotelProposalClientView;
  /** Every version AMPM has shared on the enquiry, this one with them. */
  readonly versions: readonly HotelProposalClientView[];
}

export const versionHref = (id: string) =>
  ({ pathname: "/portal/proposals/[id]", params: { id } }) as const;

/** What moved since the version before it, and the way to look back at that one (AProposal). Nothing for a first. */
export function ProposalChanges({ proposal, versions }: ProposalVersionsProps) {
  const before = versionBefore(proposal, versions);
  const changes = before ? proposalChanges(proposal, before, new Date()) : [];
  if (!before || changes.length === 0) return null;
  return (
    <Section
      title={changesTitle(proposal, before)}
      trailing={
        <Link href={versionHref(before.id)} variant="standalone">
          {`See version ${before.versionNumber}`}
        </Link>
      }
      testID="proposal-changes-list"
    >
      <FactRows items={changes} />
    </Section>
  );
}

/** What the wedding's family did with each version, by the version's id; empty for an enquiry on no wedding. */
function useVersionAnswers(enquiryId: string): ReadonlyMap<string, ClientApproval> {
  const projectId = useHotelEnquiry(enquiryId).data?.projectId ?? undefined;
  const { items } = useClientApprovals(
    { projectId, recordType: "hotel_proposal" },
    { enabled: projectId !== undefined },
  );
  return new Map(items.map((approval) => [approval.recordId, approval]));
}

/** Every version AMPM has shared, newest first, each to open. Nothing while there is only this one. */
export function OtherVersions({ proposal, versions }: ProposalVersionsProps) {
  const link = usePageLink();
  const readerId = useReaderId();
  const answers = useVersionAnswers(proposal.enquiryId);
  const now = new Date();
  const timeline = versionsNewestFirst(versions).map((version) => {
    const approval = answers.get(version.id);
    const story = approval ? versionStory(approval, readerId, now) : null;
    const turn = approval ? othersTurn(approval, readerId) : null;
    return {
      id: version.id,
      versionNumber: version.versionNumber,
      line: story ?? proposalDates(version) ?? "",
      standing: turn ? turn.chip : proposalBadge[version.status].label,
      isWaiting: version.status === "shared",
      link: link(versionHref(version.id)),
    };
  });
  return <VersionTimeline versions={timeline} shownId={proposal.id} testID="proposal-versions" />;
}
