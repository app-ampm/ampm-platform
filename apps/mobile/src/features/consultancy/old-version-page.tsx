import type { HotelProposalClientView } from "@ampm/core";
import { Button, PriceBar, Screen, Section, Text } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { Panel } from "@/components/panel";
import { usePageLink } from "@/navigation/use-page-link";

import { priceParts } from "./proposal-page.format";
import type { ProposalPageProps } from "./proposal-page";
import { ProposalDocument } from "./proposal-paper";
import { ProposalThread } from "./proposal-thread";
import { OtherVersions, versionHref } from "./proposal-versions";
import { currentVersion } from "./proposal.format";
import { ReadOnlyNote } from "./read-only-note";
import { replacedLine } from "./version-difference.format";

interface ReplacedProps {
  readonly proposal: HotelProposalClientView;
  readonly current: HotelProposalClientView | undefined;
}

/** What took its place, and the way to it: the page's one thing to do. */
function Replaced({ proposal, current }: ReplacedProps) {
  const link = usePageLink();
  if (!current)
    return (
      <Panel title="AMPM took this version back" testID="proposal-replaced">
        <Text className="text-md">We keep it so you can look back at it.</Text>
      </Panel>
    );
  const name = `version ${current.versionNumber}`;
  return (
    <Panel
      title={`Version ${current.versionNumber} replaced this`}
      tone="ivory"
      testID="proposal-replaced"
    >
      <Text className="text-md">{replacedLine(proposal, current)}</Text>
      <Button size="lg" fullWidth className="mt-2" {...link(versionHref(current.id))}>
        {`Go to ${name}`}
      </Button>
    </Panel>
  );
}

/** A version that a newer one replaced (AOldVersion): what it said, kept to look back at, and what took its place. */
export function OldVersionPage({ header, proposal, versions, stop }: ProposalPageProps) {
  return (
    <Screen width="wide" header={header}>
      <ReadOnlyNote stop={stop} />
      <PageColumns
        isSideFirst
        main={
          <>
            {proposal.lines.length > 0 ? (
              <Section title="What it said">
                <PriceBar parts={priceParts(proposal.lines)} hasBar={false} />
              </Section>
            ) : null}
            <ProposalThread proposalId={proposal.id} side="client" isOpen={false} />
          </>
        }
        side={<Replaced proposal={proposal} current={currentVersion(proposal, versions)} />}
        foot={
          <>
            <ProposalDocument proposal={proposal} />
            <OtherVersions proposal={proposal} versions={versions} />
          </>
        }
      />
    </Screen>
  );
}
