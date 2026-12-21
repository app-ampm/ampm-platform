import { useState, type ReactNode } from "react";
import { useRouter } from "expo-router";

import { useStaffProposals } from "@ampm/api-client";
import type { HotelProposalInternalView } from "@ampm/core";
import { Button, Card, QueryErrorState, Row, Skeleton, Stack, Text } from "@ampm/ui";

import { isLiveProposal, newestVersion } from "./consultancy-admin.format";
import { PROPOSAL_PAPER, ProposalPaper } from "./proposal-paper";
import { clientPreviewHref, proposalEditorHref } from "./queue-filter";

const NO_PROPOSAL = "None yet. Once the hotel has quoted, draft what you’ll offer them.";

const PROPOSALS_WITHOUT_GRANT = {
  title: "Proposals aren’t part of your role",
  description: "Ask a Super Admin if you need to read them.",
};

export interface ProposalsSectionProps {
  readonly enquiryId: string;
  /** What the client is called: "Ananya". */
  readonly callName: string;
}

/**
 * The enquiry's proposal, on paper: the version the team works on now in full, the earlier ones folded
 * away under it. A new one can be drafted only while none stands (the API refuses a second; a change is
 * a revision). "See what they see" opens the client's own page of the enquiry, whatever is here.
 */
export function ProposalsSection({ enquiryId, callName }: ProposalsSectionProps) {
  const proposals = useStaffProposals(enquiryId);
  const see = <SeeWhatTheySee enquiryId={enquiryId} callName={callName} />;
  if (proposals.isPending)
    return (
      <EmptyPaper testID="proposals-loading" actions={see}>
        <Skeleton className="h-32 w-full rounded" />
      </EmptyPaper>
    );
  if (proposals.isError)
    return (
      <EmptyPaper actions={see}>
        <QueryErrorState
          error={proposals.error}
          onRetry={() => void proposals.refetch()}
          forbidden={PROPOSALS_WITHOUT_GRANT}
        />
      </EmptyPaper>
    );
  return (
    <ProposalVersions
      items={proposals.data.items}
      enquiryId={enquiryId}
      callName={callName}
      see={see}
    />
  );
}

/** The client's own page of this enquiry (D-236), as they would read it now. */
function SeeWhatTheySee({ enquiryId, callName }: ProposalsSectionProps) {
  const router = useRouter();
  return (
    <Button
      variant="secondary"
      size="sm"
      icon="eye"
      onPress={() => router.push(clientPreviewHref(enquiryId))}
      testID="enquiry-preview-as-client"
    >
      {`See what ${callName} sees`}
    </Button>
  );
}

interface EmptyPaperProps {
  readonly children: ReactNode;
  readonly actions: ReactNode;
  readonly testID?: string | undefined;
}

/** The proposal's paper while it has no version to show. */
function EmptyPaper({ children, actions, testID }: EmptyPaperProps) {
  return (
    <Card tone="paper" padding="none" className={PROPOSAL_PAPER} testID={testID}>
      <Row gap={3} justify="between" align="center" wrap className="min-h-9">
        <Text variant="heading" accessibilityRole="header" className="text-xl md:text-2xl">
          Proposal
        </Text>
        {actions}
      </Row>
      {children}
    </Card>
  );
}

interface VersionsProps extends ProposalsSectionProps {
  readonly items: readonly HotelProposalInternalView[];
  readonly see: ReactNode;
}

function ProposalVersions({ items, enquiryId, callName, see }: VersionsProps) {
  const current = newestVersion(items);
  const earlier = items
    .filter((version) => version.id !== current?.id)
    .sort((a, b) => b.versionNumber - a.versionNumber);
  const canDraft = items.every((version) => !isLiveProposal(version.status));
  const draftNew = canDraft ? (
    <WriteButton
      enquiryId={enquiryId}
      label={current ? "Draft a new proposal" : "Draft a proposal"}
    />
  ) : null;
  if (!current)
    return (
      <EmptyPaper actions={see}>
        <Text tone="muted">{NO_PROPOSAL}</Text>
        {draftNew}
      </EmptyPaper>
    );
  const edit =
    current.status === "draft" ? (
      <WriteButton enquiryId={enquiryId} proposalId={current.id} label="Edit" />
    ) : null;
  return (
    <Stack gap={3}>
      <ProposalPaper
        proposal={current}
        callName={callName}
        actions={
          <>
            {edit}
            {see}
          </>
        }
      />
      {draftNew}
      <EarlierVersions versions={earlier} callName={callName} />
    </Stack>
  );
}

/** Opens the page a proposal is written on: a new one, or the draft as it was saved. */
function WriteButton({
  enquiryId,
  proposalId,
  label,
}: {
  readonly enquiryId: string;
  readonly proposalId?: string | undefined;
  readonly label: string;
}) {
  const router = useRouter();
  return (
    <Button
      variant="secondary"
      size="sm"
      icon={proposalId ? "edit" : "plus"}
      onPress={() => router.push(proposalEditorHref(enquiryId, proposalId))}
    >
      {label}
    </Button>
  );
}

/** The versions before the current one, folded until asked for: they are history, not the work. */
function EarlierVersions({
  versions,
  callName,
}: {
  readonly versions: readonly HotelProposalInternalView[];
  readonly callName: string;
}) {
  const [open, setOpen] = useState(false);
  if (versions.length === 0) return null;
  const count = versions.length;
  return (
    <Stack gap={3}>
      <Button
        variant="ghost"
        size="sm"
        icon={open ? "chevron-up" : "chevron-down"}
        aria-expanded={open}
        onPress={() => setOpen((shown) => !shown)}
        testID="proposals-earlier-toggle"
      >
        {`${open ? "Hide" : "Show"} ${count} earlier ${count === 1 ? "version" : "versions"}`}
      </Button>
      {open
        ? versions.map((version) => (
            <ProposalPaper key={version.id} proposal={version} callName={callName} />
          ))
        : null}
    </Stack>
  );
}
