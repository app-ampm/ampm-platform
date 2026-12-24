import { useClientApprovals, useHotelEnquiry } from "@ampm/api-client";
import type { ClientApproval, HotelProposalClientView } from "@ampm/core";
import { Callout, FactList, type PageLink } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { othersTurn } from "@/features/approvals/approvals.format";
import { versionStory } from "@/features/approvals/decided.format";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { VersionTimeline } from "@/features/approvals/version-timeline";
import { usePageLink } from "@/navigation/use-page-link";

import { proposalBadge, proposalDates } from "./consultancy.format";
import { proposalChanges, versionBefore } from "./proposal-page.format";
import { currentVersion, versionsNewestFirst } from "./proposal.format";

export interface ProposalVersionsProps {
  readonly proposal: HotelProposalClientView;
  /** Every version AMPM has shared on the enquiry, this one with them. */
  readonly versions: readonly HotelProposalClientView[];
}

function useVersionLink() {
  const link = usePageLink();
  return (id: string): PageLink => link({ pathname: "/portal/proposals/[id]", params: { id } });
}

/** What moved since the version before it (Portal-Enquiry). Nothing for a first version. */
export function ProposalChanges({ proposal, versions }: ProposalVersionsProps) {
  const before = versionBefore(proposal, versions);
  const changes = before ? proposalChanges(proposal, before) : [];
  if (!before || changes.length === 0) return null;
  return (
    <Panel
      title={`What changed since version ${before.versionNumber}`}
      testID="proposal-changes-list"
    >
      <FactList items={changes} />
    </Panel>
  );
}

/** A replaced version is kept to read; the note opens the one that replaced it. */
export function ReplacedNote({ proposal, versions }: ProposalVersionsProps) {
  const linkTo = useVersionLink();
  if (proposal.status !== "superseded") return null;
  const current = currentVersion(proposal, versions);
  return (
    <Callout
      kind="info"
      title="A newer version replaced this one"
      action={
        current
          ? {
              label: `Open version ${current.versionNumber}`,
              ...linkTo(current.id),
            }
          : undefined
      }
    >
      We keep this one so you can look back at it.
    </Callout>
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
  const linkTo = useVersionLink();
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
      chip: turn ? { label: turn.chip, tone: "warning" as const } : proposalBadge[version.status],
      link: linkTo(version.id),
    };
  });
  return <VersionTimeline versions={timeline} shownId={proposal.id} testID="proposal-versions" />;
}
