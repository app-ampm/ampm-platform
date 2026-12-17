import { useRouter } from "expo-router";

import { useHotelProposals, useProposalDocumentLink } from "@ampm/api-client";
import type { HotelProposalClientView } from "@ampm/core";
import { Callout, Card, ListItem, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { OpenLinkButton } from "../hotels-admin/open-link-button";
import { proposalBadge, proposalDates } from "./consultancy.format";
import { ProposalHeading, ProposalLines } from "./proposal-card";
import { ProposalDecision } from "./proposal-decision";
import { ProposalThread } from "./proposal-thread";
import { currentVersion, isThreadOpen, versionsNewestFirst } from "./proposal.format";

interface DetailProps {
  readonly proposal: HotelProposalClientView;
}

type Versions = readonly HotelProposalClientView[];

function useOpenVersion() {
  const router = useRouter();
  return (id: string) => router.push({ pathname: "/portal/proposals/[id]", params: { id } });
}

/** A replaced version reads as a record; the banner opens the version that replaced it. */
function SupersededBanner({ proposal, versions }: DetailProps & { readonly versions: Versions }) {
  const openVersion = useOpenVersion();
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
              onPress: () => openVersion(current.id),
            }
          : undefined
      }
    >
      This version is kept as a record; you can read it and its comments.
    </Callout>
  );
}

/** The proposal document AMPM prepared, opened through a 15-minute link each time. */
function ProposalDocument({ proposal }: DetailProps) {
  const link = useProposalDocumentLink("client");
  if (!proposal.documentId) return null;
  return (
    <Row gap={4} justify="between" align="center" testID="proposal-document">
      <Stack gap={1} className="flex-1">
        <Text weight="semibold" tone="primary">
          Proposal document
        </Text>
        <Text variant="bodySmall" tone="muted">
          Opens in a new tab through a link that lasts 15 minutes.
        </Text>
      </Stack>
      <OpenLinkButton link={link} id={proposal.id} inBrowser name="the proposal document" />
    </Row>
  );
}

/** Every version shared on this request, newest first; this one marked, the others to open. */
function VersionTimeline({ proposal, versions }: DetailProps & { readonly versions: Versions }) {
  const openVersion = useOpenVersion();
  if (versions.length < 2) return null;
  return (
    <Stack gap={3} testID="proposal-versions">
      <Text variant="heading">Versions</Text>
      {versionsNewestFirst(versions).map((version) => {
        const badge = proposalBadge[version.status];
        const isThis = version.id === proposal.id;
        return (
          <ListItem
            key={version.id}
            title={`Version ${version.versionNumber}${isThis ? " (this one)" : ""}`}
            subtitle={proposalDates(version) ?? undefined}
            trailing={<StatusChip label={badge.label} tone={badge.tone} size="sm" />}
            showChevron={!isThis}
            onPress={isThis ? undefined : () => openVersion(version.id)}
            testID={`version-${version.id}`}
          />
        );
      })}
    </Stack>
  );
}

/**
 * The body of CP-10: the version's terms in their card (gold while it waits on the client), its
 * document, the comments, and the other versions.
 */
export function ProposalDetail({ proposal }: DetailProps) {
  const isOpen = proposal.status === "shared";
  const versions = useHotelProposals(proposal.enquiryId).data?.items ?? [];
  return (
    <Stack gap={6}>
      <SupersededBanner proposal={proposal} versions={versions} />
      <Card tone={isOpen ? "gold" : "glass"} padding="lg" testID="proposal-terms">
        <Stack gap={4}>
          <ProposalHeading proposal={proposal} isOpen={isOpen} />
          <ProposalLines proposal={proposal} isOpen={isOpen} />
          <ProposalDocument proposal={proposal} />
          {isOpen ? <ProposalDecision proposal={proposal} enquiryId={proposal.enquiryId} /> : null}
        </Stack>
      </Card>
      <ProposalThread
        proposalId={proposal.id}
        side="client"
        isOpen={isThreadOpen(proposal.status)}
      />
      <VersionTimeline proposal={proposal} versions={versions} />
    </Stack>
  );
}
