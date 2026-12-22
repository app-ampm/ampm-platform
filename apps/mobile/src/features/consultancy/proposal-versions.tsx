import type { HotelProposalClientView } from "@ampm/core";
import { Callout, FactList, ListItem, StatusChip, type PageLink } from "@ampm/ui";

import { Panel } from "@/components/panel";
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

/** The other versions, newest first, each to open. Nothing while there is only this one. */
export function OtherVersions({ proposal, versions }: ProposalVersionsProps) {
  const linkTo = useVersionLink();
  const others = versionsNewestFirst(versions).filter(({ id }) => id !== proposal.id);
  if (others.length === 0) return null;
  return (
    <Panel title="Other versions" tone="night" testID="proposal-versions">
      <>
        {others.map((version, index) => {
          const badge = proposalBadge[version.status];
          return (
            <ListItem
              key={version.id}
              tone="plain"
              title={`Version ${version.versionNumber}`}
              subtitle={proposalDates(version) ?? undefined}
              trailing={<StatusChip label={badge.label} tone={badge.tone} />}
              showChevron
              {...linkTo(version.id)}
              className={index === 0 ? "border-t-0" : undefined}
              testID={`version-${version.id}`}
            />
          );
        })}
      </>
    </Panel>
  );
}
